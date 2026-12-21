// Mede a força dos níveis do computador (js/niveis.js): partidas inteiras
// entre dois níveis, com as cores alternadas, em várias threads do Node.
// Ferramenta de desenvolvimento (fora do navegador e do jsconfig.json).
//
// Uso (na raiz): C:\ferramentas\node\node.exe ferramentas/partidas-entre-niveis.mjs 5x1:100 2x1:50 ...
//   opções: --tamanho=9  --threads=10  --trabalhadores=8  --semente=1
// Cada lance repete o que o jogo faz: a busca dividida em `trabalhadores`
// partes, somadas no fim (aqui uma depois da outra, e sem o teto de tempo,
// para o resultado não depender da carga do computador).

import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { buscar } from "../js/busca.js";
import { pedrasMortas } from "../js/mortas.js";
import { Motor, PASSE } from "../js/motor.js";
import { dividirBusca, juntarResultados } from "../js/niveis.js";
import { BRANCO, KOMI, PRETO } from "../js/regras.js";

/** Joga uma partida e diz quem ganhou, pela contagem sem as pedras mortas. */
function jogarPartida({ tamanho, preto, branco, trabalhadores, semente }) {
    const motor = new Motor(tamanho);
    while (!motor.fim && motor.lances < 3 * tamanho * tamanho) {
        const partes = dividirBusca(motor.vez === PRETO ? preto : branco, trabalhadores, (semente * 1000003 + motor.lances * 101) >>> 0);
        const { ponto } = juntarResultados(partes.map(parte => buscar(motor, { ...parte, milissegundos: Infinity, quantosMelhores: Infinity })));
        if (ponto === PASSE) {
            motor.passar();
        } else if (!motor.jogar(ponto)) {
            throw new Error(`Lance proibido no lance ${motor.lances + 1}.`);
        }
    }
    const saldo = motor.saldoDeArea(pedrasMortas(motor)) - KOMI;
    return { vencedor: saldo > 0 ? PRETO : BRANCO, lances: motor.lances, acabou: motor.fim };
}

if (!isMainThread) {
    parentPort.on("message", tarefa => parentPort.postMessage({ tarefa, ...jogarPartida(tarefa) }));
} else {
    const opcao = (nome, padrao) => Number(process.argv.find(a => a.startsWith(`--${nome}=`))?.split("=")[1] ?? padrao);
    const tamanho = opcao("tamanho", 9);
    const trabalhadores = opcao("trabalhadores", 8);
    const sementeInicial = opcao("semente", 1);
    const duelos = process.argv.slice(2).filter(a => /^[1-5]x[1-5]:\d+$/.test(a)).map(texto => {
        const [a, b, partidas] = texto.split(/[x:]/).map(Number);
        return { a, b, partidas, vitorias: 0, feitas: 0, lances: 0, semFim: 0 };
    });
    const fila = duelos.flatMap((duelo, d) => Array.from({ length: duelo.partidas }, (_, i) => ({
        d, tamanho, trabalhadores, semente: sementeInicial * 10000 + d * 1000 + i,
        aDePreto: i % 2 === 0,
        preto: i % 2 === 0 ? duelo.a : duelo.b,
        branco: i % 2 === 0 ? duelo.b : duelo.a,
    })));
    const inicio = performance.now();
    const threads = Math.min(opcao("threads", Math.max(1, availableParallelism() - 2)), fila.length);
    for (let t = 0; t < threads; t++) {
        const thread = new Worker(new URL(import.meta.url));
        const proxima = () => fila.length ? thread.postMessage(fila.shift()) : void thread.terminate();
        thread.on("message", ({ tarefa, vencedor, lances, acabou }) => {
            const duelo = duelos[tarefa.d];
            duelo.feitas++;
            duelo.lances += lances;
            duelo.semFim += acabou ? 0 : 1;
            duelo.vitorias += (vencedor === PRETO) === tarefa.aDePreto ? 1 : 0;
            if (duelo.feitas % 10 === 0 || duelo.feitas === duelo.partidas) {
                console.log(`[${Math.round((performance.now() - inicio) / 1000)} s] nível ${duelo.a} x ${duelo.b}: ${duelo.vitorias} de ${duelo.feitas} (${Math.round(100 * duelo.vitorias / duelo.feitas)}%), ${Math.round(duelo.lances / duelo.feitas)} lances por partida, ${duelo.semFim} sem dois passes`);
            }
            proxima();
        });
        thread.on("error", erro => { console.error(erro); process.exit(1); });
        proxima();
    }
}
