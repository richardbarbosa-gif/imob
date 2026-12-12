<?php
/**
 * Recebe as solicitações do Selo Corretor Associado, do Cartão do Empresário, da Ouvidoria, do Multicálculo e do Fale Conosco
 * e envia por e-mail ao Sincor SC. Validação, proteções e envio ficam em inc/formularios.php (comum a todos os formulários).
 */
declare(strict_types=1);
define('SINCOR_FORM', true);
require __DIR__ . '/inc/formularios.php';

$tipo = $_POST['tipo'] ?? '';
if (!in_array($tipo, ['selo', 'cartao', 'ouvidoria', 'multicalculo', 'contato'], true)) {
    responder(400, ['ok' => false, 'mensagem' => 'Formulário inválido.']);
}
// Cartão do Empresário: um cadastro por pessoa, então uma família manda vários seguidos (titular e dependentes)
$envio = iniciar_envio($tipo, $tipo === 'cartao' ? 20 : LIMITE_POR_HORA);

// Para onde vai cada formulário (pedido do cliente em 12/12/2026): Ouvidoria para a gerência; Fale Conosco para a
// gerência e o administrativo; os demais para o administrativo (DESTINO).
$DESTINOS = [
    'ouvidoria' => ['gerencia@sincor-sc.com.br'],
    'contato'   => ['gerencia@sincor-sc.com.br', DESTINO],
];

$valores = [];
$erros = [];
$anexos = [];
$blocos = [];
$aceite = ['aceite' => ['Aceite', true, 3, 'aceite']];

if ($tipo === 'ouvidoria') {
    // Mesmos campos e listas da página original do Sincor SC (ouvidoria); a Tokio Marine, repetida na lista original, aparece uma vez só
    $SEGURADORAS = ['Allianz Seguros S/A', 'Azul Seguros S/A', 'Alfa Seguradora S/A', 'Caixa Seguradora S/A', 'Bradesco Seguros S/A', 'RSA Seguros S/A', 'Capemisa Seguradora de Vida e Previdência S/A', 'Liberty Seguros S/A', 'Metropolitan Life Seguros e Previdência Privada S/A', 'Tokio Marine Seguradora S/A', 'Mapfre Vera Cruz Seguradora S/A', 'Generali Brasil Seguros S/A', 'Chubb do Brasil Cia. de Seguros', 'Itaú Seguros S/A', 'J. Malucelli Seguradora S/A', 'Sul América Cia. Nacional de Seguros', 'Icatu Seguros S/A', 'Mongeral Aegon Seguros e Previdência S/A', 'Porto Seguro Companhia de Seguros Gerais', 'Yasuda Marítima Seguros S/A', 'Zurich Brasil Seguros', 'HDI Seguros Brasil', 'Suhai Seguradora', 'Outra'];
    $RAMOS = ['Auto', 'RE', 'Benefícios', 'Outros'];
    $DEMANDAS = ['Assistência 24 Horas', 'Vidros', 'Indenização Parcial', 'Indenização Integral', 'Carro Reserva', 'Entrega do Veículo', 'Falta ou atraso de peças', 'Liberação de reparos', 'Vistoria Prévia', 'Vistoria de Sinistro', 'Outras'];
    $pessoa = [
        'nome'      => ['Nome', true, 120, null],
        'corretora' => ['Empresa/Corretora', false, 150, null],
        'email'     => ['E-mail', true, 120, 'email'],
        'telefone'  => ['Telefone', true, 15, 'telefone'],
    ];
    $ocorrencia = [
        'seguradora'    => ['Órgão ou Seguradora', true, 80, $SEGURADORAS],
        'protocolo'     => ['Nº do protocolo/sinistro', false, 60, null],
        'cidade'        => ['Cidade/Estado', true, 100, null],
        'data_ocorrido' => ['Data do ocorrido', true, 10, 'passada'],
        'segurado'      => ['Nome do segurado', true, 120, null],
    ];
    $fatos = ['fatos' => ['Descrição dos fatos', true, 5000, null]];
    validar_campos($pessoa + $ocorrencia + $fatos + $aceite, $valores, $erros);

    // Ramo e demandas: várias opções, nenhuma obrigatória; só valem as da lista
    $marcados = function (string $campo, array $permitidos): string {
        $lista = is_array($_POST[$campo] ?? null) ? $_POST[$campo] : [];
        return implode(', ', array_values(array_intersect($permitidos, array_map('valor_enviado', $lista))));
    };
    $ramos = $marcados('ramo', $RAMOS);
    $demandas = $marcados('demandas', $DEMANDAS);

    $pdf = ['rotulo' => 'Arquivo da ocorrência', 'prefixo' => 'ouvidoria', 'max_mb' => 5, 'obrigatorio' => false,
            'tipos' => ['application/pdf' => 'pdf']];
    if ($a = ler_anexo('arquivo', $pdf, $valores['nome'] ?: 'ocorrencia', $erros)) $anexos[] = $a;
    if ($erros) responder(422, ['ok' => false, 'mensagem' => 'Confira os campos destacados.', 'erros' => $erros]);

    foreach ($pessoa as $nome => [$rotulo]) $blocos['Quem registra'][] = [$rotulo, $valores[$nome]];
    $blocos['Ocorrência'] = [
        ['Órgão ou Seguradora', $valores['seguradora']],
        ['Nº do protocolo/sinistro', $valores['protocolo']],
        ['Ramo', $ramos],
        ['Demandas', $demandas],
        ['Cidade/Estado', $valores['cidade']],
        ['Data do ocorrido', exibir_data($valores['data_ocorrido'])],
        ['Nome do segurado', $valores['segurado']],
    ];
    $blocos['Descrição dos fatos'] = [
        ['Fatos', $valores['fatos']],
        ['Aceite da Política de Privacidade', 'Sim, aceitou'],
    ];
    $assunto = ['Ouvidoria', $valores['nome'] . ' · ' . $valores['seguradora']];
} elseif ($tipo === 'selo') {
    // Mesmos campos da página original do Sincor SC (selo-corretor-associado)
    $campos = [
        'nome'      => ['Nome da corretora (PJ) ou do corretor (PF)', true, 150, null],
        'documento' => ['CNPJ ou CPF', true, 18, 'cpfcnpj'],
        'telefone'  => ['Telefone', true, 15, 'telefone'],
        'email'     => ['E-mail', true, 120, 'email'],
    ];
    validar_campos($campos + $aceite, $valores, $erros);
    if ($erros) responder(422, ['ok' => false, 'mensagem' => 'Confira os campos destacados.', 'erros' => $erros]);

    foreach ($campos as $nome => [$rotulo]) $blocos['Dados do solicitante'][] = [$rotulo, $valores[$nome]];
    $blocos['Autorização de uso do selo'] = [
        ['Termo', 'Eu, corretor de seguros inscrito na SUSEP, enquanto associado e com obrigações em dia, poderei utilizar o selo eletrônico com a logomarca do Sincor-SC em site, mídias sociais, correspondências, cartão de visita etc. Importante registrar que me comprometo a não usar tal logomarca de forma indevida, que possa acarretar ônus ou danos à imagem desta instituição, e desde já isento o Sincor-SC de qualquer responsabilidade jurídica que, porventura, venha a ser questionada na Justiça.'],
        ['Aceite do termo e da Política de Privacidade', 'Sim, aceitou'],
    ];
    $assunto = ['Solicitação do Selo Corretor Associado', $valores['nome']];
} elseif ($tipo === 'multicalculo') {
    // Mesmos campos da página original do Sincor SC (multicalculo); as duas confirmações são opcionais, como lá
    $campos = [
        'corretora'   => ['Nome da corretora', true, 150, null],
        'responsavel' => ['Nome do responsável pela corretora', true, 120, null],
        'whatsapp'    => ['WhatsApp de contato', true, 15, 'telefone'],
        'email'       => ['E-mail de contato', true, 120, 'email'],
        'filiado'     => ['A corretora é filiada ao Sincor/SC?', true, 3, 'sim_nao'],
        'autorizo'    => ['Autoriza o contato para confirmação das informações', false, 3, 'aceite'],
        'confirmo'    => ['Confirma que leu a apresentação do produto', false, 3, 'aceite'],
    ];
    validar_campos($campos + $aceite, $valores, $erros);
    if ($erros) responder(422, ['ok' => false, 'mensagem' => 'Confira os campos destacados.', 'erros' => $erros]);

    $simNao = fn(string $v): string => $v === 'sim' ? 'Sim' : 'Não';
    foreach (['corretora', 'responsavel', 'whatsapp', 'email'] as $nome) $blocos['Corretora'][] = [$campos[$nome][0], $valores[$nome]];
    $blocos['Corretora'][] = [$campos['filiado'][0], $valores['filiado'] === 'sim' ? 'Sim, sou filiado' : 'Não sou filiado'];
    $blocos['Confirmações'] = [
        [$campos['autorizo'][0], $simNao($valores['autorizo'])],
        [$campos['confirmo'][0], $simNao($valores['confirmo'])],
        ['Aceite da Política de Privacidade', 'Sim, aceitou'],
    ];
    $assunto = ['Solicitação de contato do Multicálculo', $valores['corretora']];
} elseif ($tipo === 'cartao') {
    // Cadastro do Cartão do Empresário (Sesc e Senac): um formulário por pessoa, titular ou dependente, com os campos
    // pedidos pelo cliente (documento home extras2, 12/12/2026). Contrato social só quando o titular é associado como PJ.
    $CADASTROS = ['titular' => 'Titular', 'dependente' => 'Dependente'];
    $ASSOCIADO = ['pf' => 'Pessoa física (corretor)', 'pj' => 'Pessoa jurídica (corretora)'];
    $CATEGORIAS = ['Cônjuge ou companheiro(a)', 'Filho(a) até 21 anos', 'Filho(a) estudante até 24 anos', 'Pai ou mãe', 'Neto(a)', 'Avô ou avó'];
    $SEXOS = ['Masculino', 'Feminino'];
    $ESTADOS_CIVIS = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Separado(a)', 'Viúvo(a)'];
    $ESCOLARIDADES = ['Não alfabetizado(a)', 'Educação infantil', 'Ensino fundamental incompleto', 'Ensino fundamental completo', 'Ensino médio incompleto', 'Ensino médio completo', 'Ensino superior incompleto', 'Ensino superior completo', 'Pós-graduação'];
    $RENDAS = ['Até 1 salário mínimo', 'Mais de 1 até 3 salários mínimos', 'Mais de 3 até 5 salários mínimos', 'Mais de 5 até 10 salários mínimos', 'Mais de 10 salários mínimos'];

    validar_campos(['cadastro' => ['Este cadastro é do', true, 10, array_keys($CADASTROS)]], $valores, $erros);
    $vinculo = match ($valores['cadastro']) {
        'titular'    => ['associado' => ['O titular é associado ao Sincor SC como', true, 2, array_keys($ASSOCIADO)]],
        'dependente' => ['titular_nome' => ['Nome completo do titular', true, 120, null],
                         'categoria'    => ['Categoria do dependente', true, 40, $CATEGORIAS]],
        default      => [],
    };
    $pessoa = [
        'nome'          => ['Nome completo', true, 120, null],
        'cpf'           => ['CPF', true, 14, 'cpf'],
        'rg'            => ['RG', true, 20, null],
        'nascimento'    => ['Data de nascimento', true, 10, 'nascimento_qualquer'],
        'sexo'          => ['Sexo', true, 10, $SEXOS],
        'estado_civil'  => ['Estado civil', true, 20, $ESTADOS_CIVIS],
        'escolaridade'  => ['Nível de escolaridade', true, 40, $ESCOLARIDADES],
        'renda'         => ['Faixa da renda familiar', true, 40, $RENDAS],
        'nacionalidade' => ['Nacionalidade', true, 60, null],
        'naturalidade'  => ['Naturalidade', true, 100, null],
    ];
    $contato = [
        'email'    => ['E-mail', true, 120, 'email'],
        'telefone' => ['Telefone', true, 15, 'telefone'],
    ];
    $endereco = [
        'cep'      => ['CEP', true, 9, 'cep'],
        'endereco' => ['Endereço', true, 150, null],
        'numero'   => ['Número', true, 10, null],
        'bairro'   => ['Bairro', true, 80, null],
        'cidade'   => ['Cidade', true, 80, null],
        'estado'   => ['Estado', true, 2, 'uf'],
    ];
    validar_campos($vinculo + $pessoa + $contato + $endereco + $aceite, $valores, $erros);

    $imagem = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    $documento = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png'];
    $docs = [
        'foto'      => ['rotulo' => 'Foto', 'prefixo' => 'foto', 'max_mb' => 3, 'obrigatorio' => true, 'tipos' => $imagem],
        'copia_cpf' => ['rotulo' => 'Cópia do CPF', 'prefixo' => 'cpf', 'max_mb' => 5, 'obrigatorio' => true, 'tipos' => $documento],
    ];
    $pj = $valores['cadastro'] === 'titular' && ($valores['associado'] ?? '') === 'pj';
    if ($pj) {
        $docs['contrato_social'] = ['rotulo' => 'Contrato social', 'prefixo' => 'contrato-social', 'max_mb' => 10, 'obrigatorio' => true, 'tipos' => $documento];
    }
    foreach ($docs as $campo => $cfg) {
        if ($a = ler_anexo($campo, $cfg, $valores['nome'] ?: 'cadastro', $erros)) $anexos[] = $a;
    }
    conferir_tamanho_anexos($anexos, $erros);
    if ($erros) {
        responder(422, ['ok' => false, 'mensagem' => $erros['_anexos'] ?? 'Confira os campos destacados.', 'erros' => array_diff_key($erros, ['_anexos' => 1])]);
    }

    $titular = $valores['cadastro'] === 'titular';
    $blocos['Cadastro'][] = ['Este cadastro é do', $CADASTROS[$valores['cadastro']]];
    if ($titular) {
        $blocos['Cadastro'][] = [$vinculo['associado'][0], $ASSOCIADO[$valores['associado']]];
    } else {
        $blocos['Cadastro'][] = [$vinculo['titular_nome'][0], $valores['titular_nome']];
        $blocos['Cadastro'][] = [$vinculo['categoria'][0], $valores['categoria']];
    }
    foreach ($pessoa as $nome => [$rotulo]) {
        $blocos['Dados pessoais'][] = [$rotulo, $nome === 'nascimento' ? exibir_data($valores[$nome]) : $valores[$nome]];
    }
    foreach ($contato as $nome => [$rotulo]) $blocos['Contato'][] = [$rotulo, $valores[$nome]];
    foreach ($endereco as $nome => [$rotulo]) $blocos['Endereço'][] = [$rotulo, $valores[$nome]];
    $blocos['Finalização'] = [
        ['Valor', 'R$ 20,00 anuais por usuário, pagos ao Sindicato após a validação dos documentos'],
        ['Aceite da Política de Privacidade e do envio dos dados ao Sesc SC e à FecomércioSC', 'Sim, aceitou'],
    ];
    $assunto = ['Cadastro do Cartão do Empresário', $valores['nome'] . ' · ' . ($titular ? 'titular' : 'dependente de ' . $valores['titular_nome'])];
} else {
    // Fale Conosco: mesmos campos da página Contato do site original (Nome e E-mail obrigatórios) e a mensagem,
    // que aqui também é obrigatória, porque um contato sem mensagem não tem como ser respondido
    $campos = [
        'nome'     => ['Nome', true, 120, null],
        'email'    => ['E-mail', true, 120, 'email'],
        'assunto'  => ['Assunto', false, 150, null],
        'mensagem' => ['Mensagem', true, 5000, null],
    ];
    validar_campos($campos + $aceite, $valores, $erros);
    if ($erros) responder(422, ['ok' => false, 'mensagem' => 'Confira os campos destacados.', 'erros' => $erros]);

    foreach ($campos as $nome => [$rotulo]) $blocos['Mensagem'][] = [$rotulo, $valores[$nome]];
    $blocos['Mensagem'][] = ['Aceite da Política de Privacidade', 'Sim, aceitou'];
    $assunto = ['Fale Conosco', $valores['nome'] . ($valores['assunto'] !== '' ? ' · ' . $valores['assunto'] : '')];
}

if (!enviar_email($assunto[0], $assunto[1], $envio['protocolo'], $blocos, $anexos, $valores['email'], $DESTINOS[$tipo] ?? [DESTINO])) {
    responder(502, ['ok' => false, 'mensagem' => 'Não foi possível enviar agora. Tente de novo em alguns minutos ou fale com a gente pelo (47) 3326-8894.']);
}
registrar_envio($envio['limite']);
responder(200, ['ok' => true, 'protocolo' => $envio['protocolo']]);
