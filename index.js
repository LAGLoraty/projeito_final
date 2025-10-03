// Importa os módulos necessários
const { select, input, checkbox, confirm } = require('@inquirer/prompts');
const fs = require('fs').promises;

// --- VARIÁVEIS GLOBAIS E MENSAGENS ---
let mensagem = "Bem-vindo ao seu Diário de Treinos v3.0!";
let historicoDeTreinos = [];
let exerciciosCadastrados = [];
let metas = { diasPorSemana: 0 };

// --- FUNÇÕES DE MANIPULAÇÃO DE DADOS (CARREGAR E SALVAR) ---

const carregarDados = async () => {
    try {
        const dadosTreinos = await fs.readFile("historico_de_treinos.json", "utf-8");
        historicoDeTreinos = JSON.parse(dadosTreinos);
    } catch (e) { historicoDeTreinos = []; }

    try {
        const dadosExercicios = await fs.readFile("exercicios_cadastrados.json", "utf-8");
        exerciciosCadastrados = JSON.parse(dadosExercicios);
    } catch (e) { exerciciosCadastrados = []; }

    try {
        const dadosMetas = await fs.readFile("metas.json", "utf-8");
        metas = JSON.parse(dadosMetas);
    } catch (e) { metas = { diasPorSemana: 0 }; }
};

const salvarHistorico = () => fs.writeFile("historico_de_treinos.json", JSON.stringify(historicoDeTreinos, null, 2));
const salvarExerciciosCadastrados = () => fs.writeFile("exercicios_cadastrados.json", JSON.stringify(exerciciosCadastrados, null, 2));
const salvarMetas = () => fs.writeFile("metas.json", JSON.stringify(metas, null, 2));

// --- FUNCIONALIDADES PRINCIPAIS ---

/**
 * Cadastra um novo exercício na "biblioteca" de exercícios.
 */
async function cadastrarExercicio() {
    console.clear();
    console.log("--- Cadastro de Novo Exercício na Biblioteca ---");
    const nome = await input({ message: "Nome do exercício:" });
    const grupoMuscular = await input({ message: "Grupo muscular principal:" });
    const tipo = await input({ message: "Tipo (ex: Força, Hipertrofia, Cardio):" });

    if (!nome || !grupoMuscular) {
        mensagem = "Nome e Grupo Muscular são obrigatórios.";
        return;
    }
    exerciciosCadastrados.push({ id: Date.now(), nome, grupoMuscular, tipo });
    await salvarExerciciosCadastrados();
    mensagem = `Exercício "${nome}" cadastrado com sucesso na sua biblioteca!`;
}

/**
 * Registra uma nova sessão de treino completa.
 */
async function registrarTreino() {
    console.clear();
    if (exerciciosCadastrados.length === 0) {
        mensagem = "Você precisa cadastrar exercícios na sua biblioteca antes de registrar um treino.";
        return;
    }
    
    console.log("--- Registrando Novo Treino ---");
    const tipoTreino = await input({ message: "Qual o foco do treino de hoje? (ex: Peito e Tríceps)" });

    const exerciciosDoTreino = [];
    let continuarAdicionando = true;
    while(continuarAdicionando) {
        const exerciciosSelecionadosNomes = await checkbox({
            message: "Selecione um ou mais exercícios da sua biblioteca para adicionar ao treino de hoje:",
            choices: exerciciosCadastrados.map(e => ({ name: `${e.nome} (${e.grupoMuscular})`, value: e.nome }))
        });

        for (const nome of exerciciosSelecionadosNomes) {
            console.log(`\nDetalhes para: ${nome}`);
            const series = await input({ message: "  - Séries:" });
            const repeticoes = await input({ message: "  - Repetições:" });
            const peso = await input({ message: "  - Peso (kg):" });
            exerciciosDoTreino.push({ nome, series: parseInt(series), repeticoes, peso: parseFloat(peso), concluido: true });
        }
        
        continuarAdicionando = await confirm({ message: "\nDeseja adicionar mais exercícios a este treino?", default: false });
    }

    if (exerciciosDoTreino.length === 0) {
        mensagem = "Nenhum exercício adicionado. Registro de treino cancelado.";
        return;
    }

    const duracao = await input({ message: "Duração total do treino (em minutos):" });
    const observacoes = await input({ message: "Observações sobre o treino:" });
    const concluido = await confirm({ message: "Marcar este treino como concluído?", default: true });
    
    const novoTreino = {
        id: Date.now(),
        data: new Date().toISOString().split('T')[0], // Formato AAAA-MM-DD
        tipo: tipoTreino,
        exercicios: exerciciosDoTreino,
        duracao: parseInt(duracao) || 0,
        concluido: concluido,
        observacoes: observacoes
    };

    historicoDeTreinos.unshift(novoTreino); // Adiciona no início para ficar mais recente
    await salvarHistorico();
    mensagem = "Treino registrado com sucesso no seu histórico!";
}

/**
 * Exibe o histórico de treinos e permite ver detalhes.
 */
async function verHistorico() {
    console.clear();
    if (historicoDeTreinos.length === 0) {
        mensagem = "Nenhum treino registrado no histórico.";
        return;
    }
    
    const treinoId = await select({
        message: "Selecione um treino para ver os detalhes:",
        choices: historicoDeTreinos.map(t => ({
            name: `[${t.data}] - ${t.tipo} (${t.exercicios.length} exercícios)`,
            value: t.id
        })),
        pageSize: 10,
    });
    
    const treino = historicoDeTreinos.find(t => t.id === treinoId);
    console.clear();
    console.log(`--- Detalhes do Treino: ${treino.tipo} em ${treino.data} ---`);
    console.log(`Duração: ${treino.duracao} minutos`);
    console.log(`Status: ${treino.concluido ? 'Concluído' : 'Não Concluído'}`);
    console.log(`Observações: ${treino.observacoes || 'N/A'}`);
    console.log("\nExercícios realizados:");
    treino.exercicios.forEach(ex => {
        console.log(`  - ${ex.nome}: ${ex.series}x de ${ex.repeticoes} com ${ex.peso}kg`);
    });
    
    // Pausa para o usuário ler antes de voltar ao menu
    await input({ message: "\nPressione Enter para voltar ao menu..." });
}

/**
 * Calcula e exibe estatísticas com base no histórico.
 */
async function verEstatisticas() {
    console.clear();
    if (historicoDeTreinos.length === 0) {
        mensagem = "Não há dados suficientes para gerar estatísticas.";
        return;
    }

    const totalTreinos = historicoDeTreinos.length;
    const hoje = new Date();
    const inicioSemana = new Date(hoje.setDate(hoje.getDate() - hoje.getDay()));
    
    const treinosEstaSemana = historicoDeTreinos.filter(t => new Date(t.data) >= inicioSemana).length;

    const contagemExercicios = {};
    historicoDeTreinos.forEach(treino => {
        treino.exercicios.forEach(ex => {
            contagemExercicios[ex.nome] = (contagemExercicios[ex.nome] || 0) + 1;
        });
    });

    let exercicioFavorito = "N/A";
    if (Object.keys(contagemExercicios).length > 0) {
        exercicioFavorito = Object.keys(contagemExercicios).reduce((a, b) => contagemExercicios[a] > contagemExercicios[b] ? a : b);
    }

    console.log("--- Suas Estatísticas de Treino ---");
    console.log(`- Total de treinos registrados: ${totalTreinos}`);
    console.log(`- Dias treinados esta semana: ${treinosEstaSemana}`);
    if (metas.diasPorSemana > 0) {
        console.log(`- Sua meta semanal: ${metas.diasPorSemana} dias. Progresso: ${((treinosEstaSemana / metas.diasPorSemana) * 100).toFixed(0)}%`);
    }
    console.log(`- Seu exercício mais frequente (favorito): ${exercicioFavorito}`);

    await input({ message: "\nPressione Enter para voltar ao menu..." });
}

/**
 * Permite ao usuário definir uma meta de treinos semanais.
 */
async function definirMetas() {
    console.clear();
    const dias = await input({ 
        message: "Quantos dias por semana você deseja treinar?",
        default: metas.diasPorSemana.toString()
    });
    metas.diasPorSemana = parseInt(dias) || 0;
    await salvarMetas();
    mensagem = `Meta atualizada para ${metas.diasPorSemana} dias por semana.`;
}

// --- FUNÇÃO PRINCIPAL E LOOP DO MENU ---

const mostrarMensagem = () => {
    console.clear();
    if (mensagem) {
        console.log("========================================");
        console.log(mensagem);
        console.log("========================================\n");
        mensagem = "";
    }
}

async function start() {
    await carregarDados();
    while (true) {
        mostrarMensagem();
        const opcao = await select({
            message: "Diário de Treinos - Menu Principal",
            choices: [
                { name: "Registrar Treino de Hoje", value: "registrar" },
                { name: "Ver Histórico de Treinos", value: "historico" },
                { name: "Ver Estatísticas", value: "estatisticas" },
                { name: "Cadastrar Novo Exercício (Biblioteca)", value: "cadastrar_ex" },
                { name: "Definir Meta Semanal", value: "metas" },
                { name: "Sair", value: "sair" }
            ]
        });

        switch (opcao) {
            case "registrar": await registrarTreino(); break;
            case "historico": await verHistorico(); break;
            case "estatisticas": await verEstatisticas(); break;
            case "cadastrar_ex": await cadastrarExercicio(); break;
            case "metas": await definirMetas(); break;
            case "sair":
                console.log("Bons treinos! Continue focado.");
                return;
        }
    }
}

start()