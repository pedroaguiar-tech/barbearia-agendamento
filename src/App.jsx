import { useState, useEffect } from 'react'
import './App.css'
import { db } from './firebase'
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  doc, 
  updateDoc, 
  deleteDoc,
  setDoc,
  getDocs,
  query,
  where
} from 'firebase/firestore'

// 🎄 CHAVE DO TEMA DE NATAL (Mude para false em Janeiro para voltar ao visual normal)
const MODO_NATAL = true

// 🔄 VERSÃO DA TABELA OFICIAL (Garante que o Nevou e os preços atualizados entrem no banco)
const VERSAO_TABELA_PRECOS = 4

const SERVICOS_PADRAO = [
  { id: 1, nome: 'Corte', preco: 45, duracao: '1h', imagem: '/corte.jpeg' },
  { id: 2, nome: 'Barba desenhada', preco: 35, duracao: '1h', imagem: '/barba-corte.jpeg' },
  { id: 3, nome: 'Barba raspada', preco: 25, duracao: '1h', imagem: '' },
  { id: 4, nome: 'Barba Lisa', preco: 20, duracao: '1h', imagem: '' },
  { id: 5, nome: 'Sobrancelha', preco: 15, duracao: '1h', imagem: '' },
  { id: 6, nome: 'Pezinho', preco: 15, duracao: '1h', imagem: '' },
  { id: 7, nome: 'Penteado', preco: 35, duracao: '1h', imagem: '' },
  { id: 8, nome: 'Progressiva', preco: 90, duracao: '1h', imagem: '' },
  { id: 9, nome: 'Botox', preco: 80, duracao: '1h', imagem: '' },
  { id: 10, nome: 'Nevou', preco: 70, duracao: '1h', imagem: '' },
  { id: 11, nome: 'Relaxamento', preco: 45, duracao: '1h', imagem: '' },
  { id: 12, nome: 'Hidratação', preco: 35, duracao: '1h', imagem: '' },
  { id: 13, nome: 'Luzes', preco: 75, duracao: '1h', imagem: '/luzes.jpeg' },
]

const GALERIA_PADRAO = [
  { src: '/corte.jpeg', legenda: 'Degradê Fino ✂️' },
  { src: '/luzes.jpeg', legenda: 'Reflexo Alinhado ⚡' },
  { src: '/barba-corte.jpeg', legenda: 'Barba de Respeito 🧔' },
  { src: '/taper-fade-com-risco.jpeg', legenda: 'Risco de Cria 🎨' },
  { src: '/infantil.jpeg', legenda: 'Estilo Infantil 🚀' },
]

const HORARIOS_SEMANA_PADRAO = {
  Brendon: {
    0: { abre: '09:00', fecha: '18:00' },
    1: { abre: '09:00', fecha: '18:00' },
    2: { abre: '10:00', fecha: '17:00' },
    3: { abre: '09:00', fecha: '19:00' },
    4: { abre: '09:00', fecha: '17:00' },
    5: { abre: '09:00', fecha: '21:00' },
    6: { abre: '08:00', fecha: '18:00' },
  },
  Lucas: {
    0: { abre: '09:00', fecha: '18:00' },
    1: { abre: '09:00', fecha: '20:00' },
    2: { abre: '09:00', fecha: '20:00' },
    3: { abre: '09:00', fecha: '20:00' },
    4: { abre: '09:00', fecha: '20:00' },
    5: { abre: '09:00', fecha: '20:00' },
    6: { abre: '09:00', fecha: '20:00' },
  }
}

const OPCOES_HORA_ABERTURA = ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00']
const OPCOES_HORA_FECHAMENTO = ['14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00']

function App() {
  const [passo, setPasso] = useState(1) // 1: Serviços, 2: Barbeiro, 3: Data/Horário, 4: Identificação, 5: Sucesso, 6: Painel Barbeiro, 7: Cancelar Agendamento
  const [carrinho, setCarrinho] = useState([]) 
  const [barbeiroSelecionado, setBarbeiroSelecionado] = useState('')
  const [dataSelecionada, setDataSelecionada] = useState('')
  const [horarioSelecionado, setHorarioSelecionado] = useState('')
  const [nomeCliente, setNomeCliente] = useState('')
  const [telefoneCliente, setTelefoneCliente] = useState('')
  const [carregandoAgendamento, setCarregandoAgendamento] = useState(false)

  // Ativa/desativa a classe do tema natalino no body
  useEffect(() => {
    if (MODO_NATAL) {
      document.body.classList.add('modo-natal')
    } else {
      document.body.classList.remove('modo-natal')
    }
  }, [])

  // ☁️ BANCO DE DADOS EM TEMPO REAL NA NUVEM (FIREBASE)
  const [listaAgendamentos, setListaAgendamentos] = useState([])
  const [listaFixosNuvem, setListaFixosNuvem] = useState([])
  const [configBarbeiros, setConfigBarbeiros] = useState({})

  useEffect(() => {
    const unsubscribeAgendamentos = onSnapshot(collection(db, 'agendamentos'), (snapshot) => {
      const dadosNuvem = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
      setListaAgendamentos(dadosNuvem)
    })

    const unsubscribeFixos = onSnapshot(collection(db, 'clientes_fixos'), (snapshot) => {
      const fixos = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
      setListaFixosNuvem(fixos)
    })

    const unsubscribeConfig = onSnapshot(collection(db, 'config_barbeiros'), (snapshot) => {
      const configs = {}
      snapshot.docs.forEach(doc => {
        configs[doc.id] = doc.data()
      })
      setConfigBarbeiros(configs)
    })

    return () => {
      unsubscribeAgendamentos()
      unsubscribeFixos()
      unsubscribeConfig()
    }
  }, [])

  // 🔒 ESTADOS DO PAINEL PRIVADO DO BARBEIRO
  const [senhaInput, setSenhaInput] = useState('')
  const [autenticado, setAutenticado] = useState(false)
  const [barbeiroPainel, setBarbeiroPainel] = useState('Brendon')
  const [dataFiltroPainel, setDataFiltroPainel] = useState(new Date().toISOString().split('T')[0])

  // Form de Adicionar Fixo e Bloqueios Manuais
  const [novoFixoDia, setNovoFixoDia] = useState(5)
  const [novoFixoHorario, setNovoFixoHorario] = useState('09:00')
  const [novoFixoNome, setNovoFixoNome] = useState('')
  const [bloqueioData, setBloqueioData] = useState('')
  const [bloqueioHorario, setBloqueioHorario] = useState('09:00')

  // Form de Novo Serviço e Foto
  const [novoServicoNome, setNovoServicoNome] = useState('')
  const [novoServicoPreco, setNovoServicoPreco] = useState('')
  const [novaFotoUrl, setNovaFotoUrl] = useState('')
  const [novaFotoLegenda, setNovaFotoLegenda] = useState('')

  // Form de Cancelamento pelo Cliente
  const [telefoneBusca, setTelefoneBusca] = useState('')

  const SENHA_BARBEIRO = 'castrobarber'

  // 📱 CONFIGURAÇÕES FIXAS DOS WHATSAPPS
  const dadosBarbeiros = {
    Brendon: {
      whats: '5511948260279',
      pix: '11948260279',
      titular: 'Brendon Castro'
    },
    Lucas: {
      whats: '5511983880215',
      pix: '11983880215',
      titular: 'Lucas Silva Costa'
    }
  }

  // 📋 LÊ AS CONFIGURAÇÕES DO FIREBASE COM FALLBACK AUTOMÁTICO
  function obterConfigBarbeiro(nomeBarbeiro) {
    const b = nomeBarbeiro || 'Brendon'
    const cfg = configBarbeiros[b] || {}
    const cfgBrendon = configBarbeiros['Brendon'] || {}

    const tabelaAtualizada = cfg.versaoTabela === VERSAO_TABELA_PRECOS
    const brendonAtualizado = cfgBrendon.versaoTabela === VERSAO_TABELA_PRECOS

    const servicosAtuais = tabelaAtualizada && Array.isArray(cfg.servicos)
      ? cfg.servicos
      : (brendonAtualizado && Array.isArray(cfgBrendon.servicos)
          ? cfgBrendon.servicos
          : SERVICOS_PADRAO)

    const promoAtual = tabelaAtualizada
      ? (cfg.promoAtiva ?? false)
      : (brendonAtualizado ? (cfgBrendon.promoAtiva ?? false) : false)

    return {
      folgas: cfg.folgas ?? (b === 'Brendon' ? [0, 1] : []),
      servicos: servicosAtuais,
      versaoTabela: VERSAO_TABELA_PRECOS,
      galeria: cfg.galeria ?? cfgBrendon.galeria ?? GALERIA_PADRAO,
      horariosSemana: cfg.horariosSemana ?? HORARIOS_SEMANA_PADRAO[b] ?? HORARIOS_SEMANA_PADRAO.Brendon,
      promoAtiva: promoAtual,
      precoPromoCorte: cfg.precoPromoCorte ?? cfgBrendon.precoPromoCorte ?? 40,
      liberarMesTodo: cfg.liberarMesTodo ?? cfgBrendon.liberarMesTodo ?? false,
    }
  }

  const configClienteAtiva = obterConfigBarbeiro(barbeiroSelecionado || 'Brendon')
  const tabelaServicos = configClienteAtiva.servicos
  const fotosCarrossel = configClienteAtiva.galeria

  function ehDiaPromocional(dataStr) {
    if (!dataStr) return false
    const [ano, mes, dia] = dataStr.split('-').map(Number)
    const diaSemana = new Date(ano, mes - 1, dia).getDay()
    return diaSemana === 2 || diaSemana === 3
  }

  function calcularTotalFinal() {
    const cfg = obterConfigBarbeiro(barbeiroSelecionado || 'Brendon')
    return carrinho.reduce((soma, item) => {
      const servicoAtual = cfg.servicos.find(s => s.id === item.id || s.nome === item.nome) || item
      if (servicoAtual.nome.toLowerCase() === 'corte' && cfg.promoAtiva && ehDiaPromocional(dataSelecionada)) {
        return soma + Number(cfg.precoPromoCorte)
      }
      return soma + Number(servicoAtual.preco)
    }, 0)
  }

  const totalPreco = calcularTotalFinal()

  function gerarGradeHorarios(abre, fecha) {
    const hInicio = Number((abre || '09:00').split(':')[0])
    const hFim = Number((fecha || '19:00').split(':')[0])
    const slots = []
    for (let h = hInicio; h <= hFim; h++) {
      slots.push(`${String(h).padStart(2, '0')}:00`)
    }
    return slots
  }

  function obterHorariosDoDiaSemana(barbeiro, diaSemana) {
    const cfg = obterConfigBarbeiro(barbeiro)
    const faixaDia = cfg.horariosSemana?.[diaSemana] || { abre: '09:00', fecha: '19:00' }
    return gerarGradeHorarios(faixaDia.abre, faixaDia.fecha)
  }

  function obterHorariosDisponiveis(barbeiro, dataStr) {
    if (!dataStr) return []
    const [ano, mes, dia] = dataStr.split('-').map(Number)
    const dataObj = new Date(ano, mes - 1, dia)
    const diaSemana = dataObj.getDay()

    const cfg = obterConfigBarbeiro(barbeiro)
    if (cfg.folgas.includes(diaSemana)) return []

    return obterHorariosDoDiaSemana(barbeiro, diaSemana)
  }

  function toggleServicoNoCarrinho(servico) {
    const jaAdicionado = carrinho.some(item => item.id === servico.id)
    if (jaAdicionado) setCarrinho(carrinho.filter(item => item.id !== servico.id))
    else setCarrinho([...carrinho, servico])
  }

  function selecionarBarbeiro(nome) {
    setBarbeiroSelecionado(nome)
    const cfgNovoBarbeiro = obterConfigBarbeiro(nome)
    setCarrinho(prev => prev.map(item => {
      const correspondente = cfgNovoBarbeiro.servicos.find(s => s.nome === item.nome)
      return correspondente ? correspondente : item
    }))
    setPasso(3)
  }

  function avançarParaIdentificacao(horario) {
    setHorarioSelecionado(horario)
    setPasso(4)
  }

  // 🛡️ TRAVA EM TEMPO REAL PARA EVITAR CONCORRÊNCIA E AGENDAMENTOS DUPLOS
  async function finalizarAgendamento(e) {
    e.preventDefault()
    if (nomeCliente.trim() === '' || telefoneCliente.trim() === '') {
      return alert('Por favor, preencha o seu nome e telefone.')
    }
    
    setCarregandoAgendamento(true)

    try {
      const q = query(
        collection(db, 'agendamentos'),
        where('barbeiro', '==', barbeiroSelecionado),
        where('data', '==', dataSelecionada),
        where('horario', '==', horarioSelecionado)
      )
      
      const querySnapshot = await getDocs(q)
      const jaExisteAgendamentoValido = querySnapshot.docs.some(
        docSnapshot => docSnapshot.data().status !== 'fixo_cancelado'
      )

      if (jaExisteAgendamentoValido) {
        setCarregandoAgendamento(false)
        alert('⚠️ Ops! Esse horário acabou de ser agendado por outro cliente. Escolha outro horário.')
        setPasso(3)
        return
      }

      const docRef = await addDoc(collection(db, 'agendamentos'), {
        cliente: nomeCliente.trim(),
        telefone: telefoneCliente.trim(),
        barbeiro: barbeiroSelecionado,
        data: dataSelecionada,
        horario: horarioSelecionado,
        servicos: carrinho.map(s => s.nome).join(', '),
        valor: totalPreco,
        status: 'pendente',
        sinal: 'R$ 10,00',
        criadoEm: Date.now()
      })

      if (docRef.id) {
        setCarregandoAgendamento(false)
        setPasso(5)
      } else {
        throw new Error('Não foi possível gerar a confirmação no banco.')
      }

    } catch (error) {
      setCarregandoAgendamento(false)
      console.error("Erro ao salvar no Firebase:", error)
      alert(`⚠️ Não foi possível salvar seu agendamento no sistema.\n\nMotivo: ${error.message}\n\nPor favor, tente novamente ou entre em contato pelo WhatsApp.`)
    }
  }

  function copiarPix(chave) {
    navigator.clipboard.writeText(chave)
    alert('Chave PIX copiada com sucesso!')
  }

  async function concluirAtendimento(item) {
    const valorDigitado = prompt(`Confirmar conclusão do corte de ${item.cliente}.\nQual foi o valor cobrado (R$)?`, item.valor || 45)
    if (valorDigitado !== null) {
      const valorFinal = Number(valorDigitado) || item.valor || 0
      try {
        if (item.id) {
          await updateDoc(doc(db, 'agendamentos', item.id), { status: 'concluido', valor: valorFinal })
        } else {
          await addDoc(collection(db, 'agendamentos'), {
            cliente: item.cliente, telefone: 'Cliente Fixo', barbeiro: barbeiroPainel, data: dataFiltroPainel,
            horario: item.horario || 'Fixo', servicos: 'Atendimento Fixo', valor: valorFinal, status: 'concluido', criadoEm: Date.now()
          })
        }
      } catch (error) { console.error(error) }
    }
  }

  async function cancelarAgendamento(idParaRemover) {
    if (window.confirm('Deseja realmente desmarcar este agendamento?')) {
      if (!idParaRemover) return alert('Erro: ID do agendamento não encontrado!')
      try {
        await deleteDoc(doc(db, 'agendamentos', idParaRemover))
        alert('Agendamento desmarcado com sucesso!')
      } catch (error) { 
        console.error(error)
        alert('Erro de conexão ao cancelar.')
      }
    }
  }

  async function desbloquearHorarioManual(idBloqueio) {
    if (window.confirm('Deseja desbloquear e abrir este horário novamente para os clientes?')) {
      if (!idBloqueio) return alert('Erro: ID do bloqueio não encontrado!')
      try {
        await deleteDoc(doc(db, 'agendamentos', idBloqueio))
        alert('🟢 Horário liberado com sucesso!')
      } catch (error) { 
        console.error(error)
        alert('Erro ao liberar o horário.')
      }
    }
  }

  async function liberarHorarioFixo(fixoObj) {
    if (window.confirm(`Cancelar o horário do cliente fixo (${fixoObj.cliente}) APENAS hoje e liberar a vaga?`)) {
      try {
        await addDoc(collection(db, 'agendamentos'), {
          cliente: `${fixoObj.cliente} (CANCELADO)`, telefone: 'Fixo Liberado', barbeiro: barbeiroPainel,
          data: dataFiltroPainel, horario: fixoObj.horario, servicos: 'Fixo Cancelado', valor: 0, status: 'fixo_cancelado', criadoEm: Date.now()
        })
        alert('🟢 Horário do cliente fixo liberado apenas para hoje!')
      } catch (error) { console.error(error) }
    }
  }

  async function bloquearHorarioBarbeiro(e) {
    e.preventDefault()
    if (!bloqueioData) return alert("Selecione a data")
    try {
      await addDoc(collection(db, 'agendamentos'), {
        cliente: 'Fechado/Indisponível', telefone: 'Bloqueio', barbeiro: barbeiroPainel,
        data: bloqueioData, horario: bloqueioHorario, servicos: 'Bloqueio Manual', valor: 0, status: 'bloqueado_barbeiro', criadoEm: Date.now()
      })
      alert('Horário bloqueado com sucesso!')
    } catch(err) { console.error(err) }
  }

  async function adicionarNovoFixo(e) {
    e.preventDefault()
    if (!novoFixoNome.trim()) return alert('Digite o nome do cliente fixo.')
    const conflitoNuvem = listaFixosNuvem.find(f => f.barbeiro === barbeiroPainel && f.diaSemana === Number(novoFixoDia) && f.horario === novoFixoHorario)
    if (conflitoNuvem) return alert(`O horário já está reservado para ${conflitoNuvem.cliente}!`)
    try {
      await addDoc(collection(db, 'clientes_fixos'), {
        barbeiro: barbeiroPainel, diaSemana: Number(novoFixoDia), horario: novoFixoHorario, cliente: `${novoFixoNome.trim()} (Fixo)`, criadoEm: Date.now()
      })
      setNovoFixoNome('')
      alert('Cliente fixo adicionado com sucesso!')
    } catch (error) { console.error(error) }
  }

  async function deletarFixoDefinitivo(idFixo) {
    if (window.confirm('Remover este cliente fixo definitivamente de todas as semanas?')) {
      try { 
        await deleteDoc(doc(db, 'clientes_fixos', idFixo))
        alert('Cliente fixo removido com sucesso!')
      } catch (error) { 
        console.error(error)
        alert('Erro ao remover cliente fixo.')
      }
    }
  }

  // 💾 SALVA QUALQUER CONFIGURAÇÃO DO BARBEIRO NO FIREBASE
  async function salvarConfigPainel(parcial) {
    const atual = obterConfigBarbeiro(barbeiroPainel)
    try {
      await setDoc(doc(db, 'config_barbeiros', barbeiroPainel), {
        ...atual,
        ...parcial,
        versaoTabela: VERSAO_TABELA_PRECOS
      }, { merge: true })
    } catch (error) {
      console.error(error)
      alert('Erro ao salvar configuração. Verifique sua conexão.')
    }
  }

  async function toggleDiaFolga(diaIndex) {
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const novasFolgas = atual.folgas.includes(diaIndex)
      ? atual.folgas.filter(d => d !== diaIndex)
      : [...atual.folgas, diaIndex]
    await salvarConfigPainel({ folgas: novasFolgas })
  }

  async function atualizarHorarioDia(diaIndex, campo, valor) {
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const novoHorariosSemana = {
      ...atual.horariosSemana,
      [diaIndex]: {
        ...(atual.horariosSemana[diaIndex] || { abre: '09:00', fecha: '19:00' }),
        [campo]: valor
      }
    }
    await salvarConfigPainel({ horariosSemana: novoHorariosSemana })
  }

  async function toggleModoAgendaLivre() {
    const atual = obterConfigBarbeiro(barbeiroPainel)
    await salvarConfigPainel({ liberarMesTodo: !atual.liberarMesTodo })
  }

  async function togglePromoCorte() {
    const atual = obterConfigBarbeiro(barbeiroPainel)
    await salvarConfigPainel({ promoAtiva: !atual.promoAtiva })
  }

  async function editarPrecoPromoCorte() {
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const novoValor = prompt('Qual será o novo valor promocional do Corte (Terça e Quarta)?', atual.precoPromoCorte)
    if (novoValor !== null && !isNaN(Number(novoValor)) && Number(novoValor) > 0) {
      await salvarConfigPainel({ precoPromoCorte: Number(novoValor) })
    }
  }

  async function atualizarPrecoServico(idServico, novoPreco) {
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const servicosAtualizados = atual.servicos.map(s => s.id === idServico ? { ...s, preco: Number(novoPreco) } : s)
    await salvarConfigPainel({ servicos: servicosAtualizados })
  }

  async function sincronizarPrecosParaTodos() {
    if (!window.confirm(`Copiar toda a tabela de preços e promoções de ${barbeiroPainel} para o outro barbeiro também?`)) return
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const outroBarbeiro = barbeiroPainel === 'Brendon' ? 'Lucas' : 'Brendon'
    const cfgOutro = obterConfigBarbeiro(outroBarbeiro)
    try {
      await setDoc(doc(db, 'config_barbeiros', outroBarbeiro), {
        ...cfgOutro,
        servicos: atual.servicos,
        promoAtiva: atual.promoAtiva,
        precoPromoCorte: atual.precoPromoCorte,
        versaoTabela: VERSAO_TABELA_PRECOS,
      }, { merge: true })
      alert(`Preços sincronizados com ${outroBarbeiro} com sucesso!`)
    } catch (error) {
      console.error(error)
      alert('Erro ao sincronizar preços.')
    }
  }

  async function adicionarNovoServico(e) {
    e.preventDefault()
    if (!novoServicoNome.trim() || !novoServicoPreco) return
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const novoServ = { id: Date.now(), nome: novoServicoNome.trim(), preco: Number(novoServicoPreco), duracao: '1h', imagem: '' }
    await salvarConfigPainel({ servicos: [...atual.servicos, novoServ] })
    setNovoServicoNome('')
    setNovoServicoPreco('')
  }

  async function removerServico(idServico) {
    if (!window.confirm('Excluir este serviço da tabela?')) return
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const servicosFiltrados = atual.servicos.filter(s => s.id !== idServico)
    await salvarConfigPainel({ servicos: servicosFiltrados })
  }

  async function adicionarNovaFotoGaleria(e) {
    e.preventDefault()
    if (!novaFotoUrl.trim()) return
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const novaFoto = { src: novaFotoUrl.trim(), legenda: novaFotoLegenda.trim() || 'Corte no Estilo ✂️' }
    await salvarConfigPainel({ galeria: [...atual.galeria, novaFoto] })
    setNovaFotoUrl('')
    setNovaFotoLegenda('')
  }

  async function removerFotoGaleria(indexFoto) {
    const atual = obterConfigBarbeiro(barbeiroPainel)
    const galeriaFiltrada = atual.galeria.filter((_, idx) => idx !== indexFoto)
    await salvarConfigPainel({ galeria: galeriaFiltrada })
  }

  function enviarNotificacaoWhats() {
    const infoBarbeiro = dadosBarbeiros[barbeiroSelecionado]
    const listaNomesServicos = carrinho.map(s => s.nome).join(', ')
    const textoMensagem = `✂️ *NOVO AGENDAMENTO PELO SITE* ✂️\n\n👤 *Cliente:* ${nomeCliente}\n📱 *WhatsApp:* ${telefoneCliente}\n----------------------------------\n📦 *Serviço(s):* ${listaNomesServicos}\n💈 *Barbeiro Escolhido:* ${barbeiroSelecionado}\n📅 *Data:* ${formatarData(dataSelecionada)}\n🕒 *Horário:* às ${horarioSelecionado}\n----------------------------------\n💰 *Valor Total:* R$ ${totalPreco},00\n💵 *Sinal Efetuado:* R$ 10,00 (PIX)\n\n_Estou enviando o comprovante de R$ 10,00 em anexo para confirmar a reserva da minha vaga!_`
    window.open(`https://api.whatsapp.com/send?phone=${infoBarbeiro.whats}&text=${encodeURIComponent(textoMensagem)}`, '_blank')
  }

  function formatarData(data) {
    if (!data) return ''
    const [ano, mes, dia] = data.split('-')
    return `${dia}/${mes}/${ano}`
  }

  // 🟢 REGRA DAS JANELAS DE DIAS (COM CHAVE PARA LIBERAR O MÊS TODO NO PAINEL)
  function verificarDiaBloqueado(dataString) {
    if (!dataString) return false
    
    const hoje = new Date()
    const hojeZerado = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
    
    const [ano, mes, dia] = dataString.split('-').map(Number)
    const dataAlvo = new Date(ano, mes - 1, dia)
    
    if (dataAlvo < hojeZerado) return true

    const cfg = obterConfigBarbeiro(barbeiroSelecionado || 'Brendon')
    if (cfg.liberarMesTodo) return false
    
    const agora = new Date()
    let ultimaAbertura = new Date(agora)
    ultimaAbertura.setHours(21, 0, 0, 0)

    while (true) {
      const diaSemana = ultimaAbertura.getDay()
      const jaPassou = agora >= ultimaAbertura
      if ((diaSemana === 0 || diaSemana === 3) && jaPassou) {
        break
      }
      ultimaAbertura.setTime(ultimaAbertura.getTime() - (12 * 60 * 60 * 1000))
    }

    const diaSemanaAbertura = ultimaAbertura.getDay()
    let inicioLiberado = new Date(ultimaAbertura)
    let fimLiberado = new Date(ultimaAbertura)

    if (diaSemanaAbertura === 0) {
      inicioLiberado.setDate(inicioLiberado.getDate() + 1) // Segunda
      fimLiberado.setDate(fimLiberado.getDate() + 3)     // Quarta
    } else {
      inicioLiberado.setDate(inicioLiberado.getDate() + 1) // Quinta
      fimLiberado.setDate(fimLiberado.getDate() + 4)     // Domingo
    }

    const inicioZ = new Date(inicioLiberado.getFullYear(), inicioLiberado.getMonth(), inicioLiberado.getDate())
    const fimZ = new Date(fimLiberado.getFullYear(), fimLiberado.getMonth(), fimLiberado.getDate())
    const alvoZ = new Date(dataAlvo.getFullYear(), dataAlvo.getMonth(), dataAlvo.getDate())

    if (alvoZ >= inicioZ && alvoZ <= fimZ) {
      return false
    }

    return true
  }

  function checarHorarioOcupado(horario) {
    const registroNuvem = listaAgendamentos.find(item => item.data === dataSelecionada && item.barbeiro === barbeiroSelecionado && item.horario === horario)
    if (registroNuvem) {
      if (registroNuvem.status === 'fixo_cancelado') return { ocupado: false, motivo: '' }
      if (registroNuvem.status === 'bloqueado_barbeiro') return { ocupado: true, motivo: 'Indisponível' }
      return { ocupado: true, motivo: registroNuvem.cliente }
    }

    if (dataSelecionada) {
      const hoje = new Date()
      const anoH = hoje.getFullYear()
      const mesH = String(hoje.getMonth() + 1).padStart(2, '0')
      const diaH = String(hoje.getDate()).padStart(2, '0')
      const dataHojeLocal = `${anoH}-${mesH}-${diaH}`

      if (dataSelecionada === dataHojeLocal) {
        const horaAtual = hoje.getHours()
        const horaSlot = Number(horario.split(':')[0])
        if (horaSlot <= horaAtual) {
          return { ocupado: true, motivo: 'Horário Passou' }
        }
      }
    }

    if (dataSelecionada) {
      const [ano, mes, dia] = dataSelecionada.split('-').map(Number)
      const diaSemana = new Date(ano, mes - 1, dia).getDay()

      const fixoNuvem = listaFixosNuvem.find(f => f.barbeiro === barbeiroSelecionado && f.diaSemana === diaSemana && f.horario === horario)
      if (fixoNuvem) return { ocupado: true, motivo: fixoNuvem.cliente }
    }
    return { ocupado: false, motivo: '' }
  }

  function validarAcessoBarbeiro(e) {
    e.preventDefault()
    if (senhaInput === SENHA_BARBEIRO) { setAutenticado(true); setSenhaInput('') } 
    else { alert('Senha incorreta!'); setSenhaInput('') }
  }

  // 📊 CÁLCULOS DO DASHBOARD
  const hojeCalc = new Date()
  const dataHojeString = `${hojeCalc.getFullYear()}-${String(hojeCalc.getMonth() + 1).padStart(2, '0')}-${String(hojeCalc.getDate()).padStart(2, '0')}`
  const mesAtual = hojeCalc.getMonth()

  const agendamentosBarbeiro = listaAgendamentos.filter(item => item.barbeiro === barbeiroPainel && item.status !== 'fixo_cancelado' && item.status !== 'bloqueado_barbeiro')
  const agendamentosConcluidos = agendamentosBarbeiro.filter(item => item.status === 'concluido')

  const faturamentoHoje = agendamentosConcluidos.filter(item => item.data === dataHojeString).reduce((total, item) => total + item.valor, 0)
  const faturamentoMes = agendamentosConcluidos.filter(item => { const [, mes] = item.data.split('-').map(Number); return (mes - 1) === mesAtual }).reduce((total, item) => total + item.valor, 0)
  const clientesAtendidosMes = agendamentosConcluidos.filter(item => { const [, mes] = item.data.split('-').map(Number); return (mes - 1) === mesAtual }).length

  function obterLinhaDoTempoDoDia() {
    if (!dataFiltroPainel) return []
    const [ano, mes, dia] = dataFiltroPainel.split('-').map(Number)
    const diaSemana = new Date(ano, mes - 1, dia).getDay()
    const todosHorariosDia = obterHorariosDisponiveis(barbeiroPainel, dataFiltroPainel)
    
    return todosHorariosDia.map(horario => {
      const regNuvem = listaAgendamentos.find(item => item.data === dataFiltroPainel && item.barbeiro === barbeiroPainel && item.horario === horario)
      
      if (regNuvem && regNuvem.status !== 'fixo_cancelado') {
        if (regNuvem.status === 'bloqueado_barbeiro') return { horario, cliente: 'Bloqueio Manual', tipo: 'Bloqueio', status: 'bloqueado', item: regNuvem }
        return { horario, cliente: regNuvem.cliente, tipo: 'Site', status: regNuvem.status, item: regNuvem }
      }

      const fixoNuvem = listaFixosNuvem.find(f => f.barbeiro === barbeiroPainel && f.diaSemana === diaSemana && f.horario === horario)
      if (fixoNuvem && (!regNuvem || regNuvem.status !== 'fixo_cancelado')) return { horario, cliente: fixoNuvem.cliente, tipo: 'Fixo', status: 'fixo', item: fixoNuvem }

      return { horario, cliente: 'Livre / Disponível', tipo: 'Livre', status: 'livre', item: null }
    })
  }

  const linhaDoTempoHoje = obterLinhaDoTempoDoDia()
  const diasNomesMap = ['Domingo', 'Segunda', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']

  const configPainelAtiva = obterConfigBarbeiro(barbeiroPainel)
  const folgasBarbeiroPainel = configPainelAtiva.folgas
  const servicosBarbeiroPainel = configPainelAtiva.servicos
  const galeriaBarbeiroPainel = configPainelAtiva.galeria
  const horariosSemanaPainel = configPainelAtiva.horariosSemana
  const precoCorteSugerido = servicosBarbeiroPainel.find(s => s.nome.toLowerCase() === 'corte')?.preco || 45

  const horariosParaSelectFixo = Array.from(new Set([
    ...obterHorariosDoDiaSemana(barbeiroPainel, Number(novoFixoDia)),
    '08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00','22:00'
  ])).sort()

  const quadroGeralFormDia = obterHorariosDoDiaSemana(barbeiroPainel, Number(novoFixoDia)).map(h => {
    const fixoNuvem = listaFixosNuvem.find(f => f.barbeiro === barbeiroPainel && f.diaSemana === Number(novoFixoDia) && f.horario === h)
    if (fixoNuvem) return { horario: h, cliente: fixoNuvem.cliente, ocupado: true, idNuvem: fixoNuvem.id }
    return { horario: h, cliente: 'Livre / Disponível', ocupado: false, idNuvem: null }
  })

  const todosFixosDoBarbeiroPainel = listaFixosNuvem
    .filter(f => f.barbeiro === barbeiroPainel)
    .sort((a, b) => a.diaSemana - b.diaSemana || a.horario.localeCompare(b.horario))

  const meusAgendamentosPesquisa = listaAgendamentos.filter(ag => ag.telefone === telefoneBusca && ag.status === 'pendente')

  return (
    <>
      {/* 🔒 BOTÃO DISCRETO DE ACESSO AO PAINEL NO CANTO SUPERIOR ESQUERDO */}
      {passo !== 6 && (
        <button
          type="button"
          className="btn-acesso-painel-topo"
          onClick={() => setPasso(6)}
          title="Acesso Interno do Barbeiro"
        >
          🔒 Painel
        </button>
      )}

      {MODO_NATAL && (
        <>
          {/* 🎅 PAPAI NOEL SOBREVOANDO COM O TRENÓ */}
          <div className="ceu-treno-natal" aria-hidden="true">
            <div className="treno-voador">
              <svg viewBox="0 0 320 75" className="svg-treno-natal" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Rastro mágico dourado */}
                <path d="M185 46 Q245 38 315 50" stroke="rgba(236, 204, 104, 0.45)" strokeWidth="2" strokeDasharray="3 5" />
                <circle cx="215" cy="40" r="1.8" fill="#eccc68" opacity="0.85" />
                <circle cx="242" cy="46" r="1.4" fill="#ffffff" opacity="0.8" />
                <circle cx="270" cy="41" r="1.8" fill="#eccc68" opacity="0.7" />
                <circle cx="295" cy="48" r="1.2" fill="#ffffff" opacity="0.6" />

                {/* Rédeas */}
                <path d="M52 36 Q88 42 126 39" stroke="rgba(236, 204, 104, 0.7)" strokeWidth="1.2" />

                {/* Rena 1 (Frente - Rudolph) */}
                <g transform="translate(22, 22)">
                  <ellipse cx="22" cy="18" rx="10" ry="5.5" fill="#d6a36c" />
                  <circle cx="11" cy="11" r="4.5" fill="#d6a36c" />
                  {/* Chifres */}
                  <path d="M12 7 L14 1 M14 4 L17 2 M10 7 L8 2" stroke="#f7e3c3" strokeWidth="1.3" strokeLinecap="round" />
                  {/* Nariz vermelho brilhante do Rudolph */}
                  <circle cx="6.5" cy="11.5" r="2.2" fill="#ff3b30" />
                  {/* Pernas correndo no ar */}
                  <path d="M15 22 L10 29 M19 22 L17 30 M28 22 L33 29 M30 21 L36 26" stroke="#d6a36c" strokeWidth="1.8" strokeLinecap="round" />
                </g>

                {/* Rena 2 (Atrás) */}
                <g transform="translate(64, 25)">
                  <ellipse cx="22" cy="18" rx="10" ry="5.5" fill="#c48f56" />
                  <circle cx="11" cy="11" r="4.5" fill="#c48f56" />
                  <path d="M12 7 L14 1 M14 4 L17 2 M10 7 L8 2" stroke="#f7e3c3" strokeWidth="1.3" strokeLinecap="round" />
                  <path d="M15 22 L10 29 M19 22 L17 30 M28 22 L33 29 M30 21 L36 26" stroke="#c48f56" strokeWidth="1.8" strokeLinecap="round" />
                </g>

                {/* Trenó + Papai Noel */}
                <g transform="translate(115, 16)">
                  {/* Saco de presentes */}
                  <circle cx="52" cy="24" r="9" fill="#8b4513" />
                  {/* Papai Noel */}
                  <circle cx="36" cy="22" r="8" fill="#d62828" />
                  <circle cx="35" cy="12" r="5" fill="#ffe0bd" />
                  {/* Barba branca */}
                  <path d="M30 13 Q35 20 40 13" fill="#ffffff" />
                  {/* Gorro */}
                  <path d="M30 9 L36 2 L42 9 Z" fill="#d62828" />
                  <circle cx="42" cy="4" r="2" fill="#ffffff" />
                  {/* Corpo do Trenó */}
                  <path d="M12 24 C16 36, 56 36, 62 22 L66 22 C63 39, 14 40, 8 24 Z" fill="#b91c1c" stroke="#eccc68" strokeWidth="1.2" />
                  {/* Patins dourados do trenó */}
                  <path d="M6 42 Q2 38 6 35 M6 42 L64 42 Q70 42 71 37" stroke="#eccc68" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M20 36 L20 42 M50 36 L50 42" stroke="#eccc68" strokeWidth="1.8" />
                </g>
              </svg>
            </div>
          </div>

          {/* ❄️ FLOCOS DE NEVE */}
          <div className="flocos-neve" aria-hidden="true">
            <span className="floco">❄</span>
            <span className="floco">❅</span>
            <span className="floco">❆</span>
            <span className="floco">❄</span>
            <span className="floco">❅</span>
            <span className="floco">❆</span>
            <span className="floco">❄</span>
            <span className="floco">❅</span>
            <span className="floco">❆</span>
            <span className="floco">❄</span>
          </div>
        </>
      )}

      <div className="container" style={{ paddingBottom: passo === 1 && carrinho.length > 0 ? '100px' : '20px' }}>
        <header className="barber-header">
          <div className="logo-natal-box">
            {MODO_NATAL && <span className="gorro-natal-logo">🎅</span>}
            <img src="/logo-barbearia.jpeg" alt="Logo Barbearia de Castro Cort's" className="logo-oficial" onClick={() => setPasso(6)} style={{ cursor: 'pointer' }} />
          </div>
          {MODO_NATAL && (
            <div>
              <span className="selo-natal-topo">🎄 Especial de Natal & Fim de Ano 🎅</span>
            </div>
          )}
          <div className="divisor-linha"></div>
        </header>

        {/* PASSO 1 */}
        {passo === 1 && (
          <div className="conteudo-passo">
            <div className="secao-galeria-topo">
              <h3 className="titulo-galeria">{MODO_NATAL ? 'Cortes de Fim de Ano 🎄' : 'Cortes da Casa ⚡'}</h3>
              <div className="carrossel-container">
                {fotosCarrossel.map((foto, index) => (
                  <div key={index} className="carrossel-item">
                    <img src={foto.src} alt={foto.legenda} className="carrossel-img" />
                    <span className="carrossel-legenda">{foto.legenda}</span>
                  </div>
                ))}
              </div>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <p className="instrucao" style={{ margin: 0 }}>{MODO_NATAL ? '🎁 Selecione seus serviços:' : 'Selecione seus serviços:'}</p>
              <button onClick={() => setPasso(7)} style={{ backgroundColor: '#1e1e1e', color: '#eccc68', border: '1px solid #eccc68', padding: '6px 12px', borderRadius: '6px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer' }}>
                Desmarcar Horário ❌
              </button>
            </div>

            <div className="lista-servicos">
              {tabelaServicos.map((servico) => {
                const estaNoCarrinho = carrinho.some(item => item.id === servico.id)
                const mostrarPromo = servico.nome.toLowerCase() === 'corte' && configClienteAtiva.promoAtiva
                return (
                  <div key={servico.id} className={estaNoCarrinho ? 'card-servico-item item-selecionado' : 'card-servico-item'}>
                    <div className="servico-bloco-esquerdo">
                      {servico.imagem ? <img src={servico.imagem} alt={servico.nome} className="servico-img-miniatura" /> : <div className="servico-img-placeholder">{MODO_NATAL ? '🎄' : '✂️'}</div>}
                      <div className="servico-info">
                        <h3>{servico.nome} {mostrarPromo && (<span style={{ fontSize: '10px', backgroundColor: '#eccc68', color: '#000', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px', fontWeight: 'bold' }}>🔥 PROMO TER / QUA</span>)}</h3>
                        <p>⏰ Duração: {servico.duracao}</p>
                        {mostrarPromo && (<p style={{ fontSize: '10px', color: '#2ed573', fontWeight: 'bold', margin: '2px 0 0 0' }}>Terça e Quarta por R$ {configClienteAtiva.precoPromoCorte},00!</p>)}
                      </div>
                    </div>
                    <div className="servico-preco-acao">
                      <span className="preco">R$ {servico.preco},00</span>
                      <button className={estaNoCarrinho ? 'btn-remover-item' : 'btn-adicionar-item'} onClick={() => toggleServicoNoCarrinho(servico)}>
                        {estaNoCarrinho ? 'Remover ❌' : 'Adicionar ➕'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
            {carrinho.length > 0 && (
              <div className="barra-carrinho-fixa">
                <div className="info-carrinho">
                  <span className="qtd-itens">{carrinho.length} {carrinho.length === 1 ? 'serviço' : 'serviços'} selecionado(s)</span>
                  <span className="valor-total-carrinho">Subtotal: <strong>R$ {carrinho.reduce((s, i) => s + Number(i.preco), 0)},00</strong></span>
                </div>
                <button className="btn-avancar-fluxo" onClick={() => setPasso(2)}>Escolher Barbeiro ➔</button>
              </div>
            )}
          </div>
        )}

        {/* PASSO 2 */}
        {passo === 2 && (
          <div className="card-secao conteudo-passo">
            <div className="badge-multi-servicos">Selecionados: <strong>{carrinho.map(s => s.nome).join(', ')}</strong></div>
            <h3>{MODO_NATAL ? '🎅 Com quem você quer agendar?' : 'Com quem você quer agendar?'}</h3>
            <div className="lista-barbeiros">
              <div className="card-barbeiro">
                <div className="clique-selecao" onClick={() => selecionarBarbeiro('Brendon')}><span className="barbeiro-nome">{MODO_NATAL ? '🎅 Brendon' : '✂️ Brendon'}</span></div>
                <a href="https://www.instagram.com/brendon_barber01?igsh=enJ6a2lsZ2dwODBk" target="_blank" rel="noopener noreferrer" className="btn-instagram">📸 Ver Portfólio</a>
              </div>
              <div className="card-barbeiro">
                <div className="clique-selecao" onClick={() => selecionarBarbeiro('Lucas')}><span className="barbeiro-nome">{MODO_NATAL ? '🎅 Lucas' : '✂️ Lucas'}</span></div>
                <a href="https://www.instagram.com/lc.barbeer011?igsh=MW94aWF1dzl5bmE3aw==" target="_blank" rel="noopener noreferrer" className="btn-instagram">📸 Ver Portfólio</a>
              </div>
            </div>
            <button className="btn-voltar" onClick={() => setPasso(1)}>Voltar</button>
          </div>
        )}

        {/* PASSO 3 */}
        {passo === 3 && (
          <div className="card-horarios conteudo-passo">
            <div className="resumo-escolhas">
              <p>Serviços: <strong>{carrinho.map(s => s.nome).join(', ')}</strong></p>
              <p>Profissional: <strong>{barbeiroSelecionado}</strong></p>
              <p>Valor Total: <strong>R$ {totalPreco},00</strong></p>
            </div>
            <h3>{MODO_NATAL ? '❄️ 1. Escolha o dia do atendimento:' : '1. Escolha o dia do atendimento:'}</h3>
            <input type="date" className="input-data" value={dataSelecionada} onChange={(e) => setDataSelecionada(e.target.value)} />

            {dataSelecionada && carrinho.some(i => i.nome.toLowerCase() === 'corte') && configClienteAtiva.promoAtiva && ehDiaPromocional(dataSelecionada) && (
              <div style={{ backgroundColor: '#1b3b22', border: '1px solid #2ed573', padding: '10px', borderRadius: '8px', margin: '10px 0', fontSize: '12px', color: '#2ed573', fontWeight: 'bold' }}>
                🎉 Desconto Aplicado! Promoção de Terça/Quarta: Corte por apenas R$ {configClienteAtiva.precoPromoCorte},00!
              </div>
            )}

            {(() => {
              if (dataSelecionada && verificarDiaBloqueado(dataSelecionada)) {
                return <div className="aviso-fechado"><p>🚫 Agenda indisponível! Escolha dias liberados para agendamento.</p></div>
              }

              if (dataSelecionada) {
                const listaHorarios = obterHorariosDisponiveis(barbeiroSelecionado, dataSelecionada)
                if (listaHorarios.length === 0) {
                  return (
                    <div className="aviso-fechado" style={{ marginTop: '15px' }}>
                      <p>😴 O {barbeiroSelecionado} está de folga nesta data! Escolha outro dia da semana.</p>
                    </div>
                  )
                }

                return (
                  <div className="secao-horas-animada">
                    <h3>{MODO_NATAL ? `🎄 2. Horários para (${formatarData(dataSelecionada)}):` : `2. Horários para (${formatarData(dataSelecionada)}):`}</h3>
                    <div className="grade-horarios">
                      {listaHorarios.map((horario) => {
                        const { ocupado, motivo } = checarHorarioOcupado(horario)
                        return (
                          <button 
                            key={horario} disabled={ocupado}
                            className={`btn-horario ${ocupado ? 'horario-bloqueado' : ''}`}
                            style={{ opacity: ocupado ? 0.4 : 1, cursor: ocupado ? 'not-allowed' : 'pointer', backgroundColor: ocupado ? '#444' : '' }}
                            onClick={() => !ocupado && avançarParaIdentificacao(horario)}
                          >
                            {horario} {ocupado ? `(${motivo})` : ''}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              }
              return null
            })()}
            <button className="btn-voltar" onClick={() => setPasso(2)}>Voltar</button>
          </div>
        )}

        {/* PASSO 4 */}
        {passo === 4 && (
          <div className="card-secao conteudo-passo">
            <div className="resumo-escolhas">
              <p>Serviço(s): <strong>{carrinho.map(s => s.nome).join(', ')}</strong></p>
              <p>Barbeiro: <strong>{barbeiroSelecionado}</strong></p>
              <p>Data e Horário: <strong>{formatarData(dataSelecionada)} às {horarioSelecionado}</strong></p>
              <p>Total do Atendimento: <strong>R$ {totalPreco},00</strong></p>
            </div>
            <h3>{MODO_NATAL ? '🎁 Para quem é o agendamento?' : 'Para quem é o agendamento?'}</h3>
            <form onSubmit={finalizarAgendamento} className="formulario-cliente">
              <input type="text" placeholder="Seu Nome Completo" value={nomeCliente} onChange={(e) => setNomeCliente(e.target.value)} disabled={carregandoAgendamento} />
              <input type="tel" placeholder="Seu Telefone (WhatsApp)" value={telefoneCliente} onChange={(e) => setTelefoneCliente(e.target.value)} disabled={carregandoAgendamento} />
              <div style={{ backgroundColor: '#181818', padding: '15px', borderRadius: '10px', marginTop: '10px', border: '1px solid #eccc68', textAlign: 'left' }}>
                <h4 style={{ color: '#eccc68', margin: '0 0 8px 0', fontSize: '14px' }}>📌 Garantia de Reserva (R$ 10,00)</h4>
                <p style={{ fontSize: '11px', color: '#ccc', margin: '0 0 10px 0' }}>Para confirmar a sua vaga, faça o envio do sinal via PIX (descontado do total).</p>
                <div style={{ backgroundColor: '#222', padding: '10px', borderRadius: '6px', fontSize: '12px', marginBottom: '6px' }}>
                  <p style={{ margin: '0 0 4px 0' }}><strong>Titular:</strong> {dadosBarbeiros[barbeiroSelecionado]?.titular}</p>
                  <p style={{ margin: '0 0 8px 0' }}><strong>Chave PIX:</strong> {dadosBarbeiros[barbeiroSelecionado]?.pix}</p>
                  <button type="button" onClick={() => copiarPix(dadosBarbeiros[barbeiroSelecionado]?.pix)} style={{ backgroundColor: '#eccc68', color: '#000', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px' }}>📋 Copiar Chave PIX</button>
                </div>
              </div>
              <button type="submit" className="btn-confirmar" style={{ marginTop: '10px' }} disabled={carregandoAgendamento}>
                {carregandoAgendamento ? 'Verificando vaga... ⏳' : 'Avançar e Enviar Comprovante 📲'}
              </button>
            </form>
            <button className="btn-voltar" onClick={() => setPasso(3)} disabled={carregandoAgendamento}>Voltar</button>
          </div>
        )}

        {/* PASSO 5 */}
        {passo === 5 && (
          <div className="card-sucesso conteudo-passo">
            <h2>{MODO_NATAL ? '🛷 Agendamento Reservado! 🎄' : '🔔 Agendamento Reservado!'}</h2>
            <p style={{ fontSize: '13px', color: '#ccc', marginBottom: '20px' }}>Clique no botão abaixo para abrir o WhatsApp do barbeiro e enviar o comprovante de R$ 10,00!</p>
            <button className="btn-enviar-whats-notificacao" onClick={enviarNotificacaoWhats}>Enviar Comprovante no WhatsApp 💬</button>
            <button className="btn-voltar" style={{ marginTop: '15px' }} onClick={() => { setPasso(1); setCarrinho([]); setDataSelecionada(''); setNomeCliente(''); setTelefoneCliente(''); }}>Novo Agendamento</button>
          </div>
        )}

        {/* PASSO 7: CANCELAR AGENDAMENTO DO CLIENTE */}
        {passo === 7 && (
          <div className="card-secao conteudo-passo">
            <h3>Meus Agendamentos</h3>
            <p style={{ fontSize: '12px', color: '#aaa', marginBottom: '15px' }}>Digite seu número de telefone (WhatsApp) para buscar e cancelar seus horários marcados:</p>
            <input 
              type="tel" 
              placeholder="Seu Telefone (Ex: 11988887777)" 
              className="input-data" 
              value={telefoneBusca} 
              onChange={(e) => setTelefoneBusca(e.target.value)} 
            />

            <div style={{ marginTop: '15px', textAlign: 'left' }}>
              {telefoneBusca.length > 5 && meusAgendamentosPesquisa.length === 0 && (
                <p style={{ fontSize: '12px', color: '#ff4757' }}>Nenhum agendamento encontrado para este número.</p>
              )}
              
              {meusAgendamentosPesquisa.map(ag => (
                <div key={ag.id} style={{ backgroundColor: '#222', padding: '12px', borderRadius: '8px', marginBottom: '10px', borderLeft: '4px solid #eccc68' }}>
                  <p style={{ margin: '0 0 5px 0', fontSize: '14px', fontWeight: 'bold' }}>{formatarData(ag.data)} às {ag.horario}</p>
                  <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#aaa' }}>Profissional: {ag.barbeiro} | Serviço: {ag.servicos}</p>
                  <button onClick={() => cancelarAgendamento(ag.id)} style={{ backgroundColor: '#ff4757', color: '#fff', border: 'none', padding: '8px 12px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', width: '100%' }}>
                    Desmarcar Horário ❌
                  </button>
                </div>
              ))}
            </div>
            <button className="btn-voltar" onClick={() => setPasso(1)}>Voltar ao Início</button>
          </div>
        )}

        {/* 🔒 PASSO 6: PAINEL DO BARBEIRO (AUTONOMIA TOTAL) */}
        {passo === 6 && (
          <div className="card-secao conteudo-passo">
            {!autenticado ? (
              <div className="login-barbeiro">
                <h3>🔒 Acesso Interno</h3>
                <p className="instrucao">Digite a senha da equipe para gerenciar a bancada:</p>
                <form onSubmit={validarAcessoBarbeiro} className="formulario-cliente">
                  <input type="password" placeholder="Senha de Acesso" value={senhaInput} onChange={(e) => setSenhaInput(e.target.value)} />
                  <button type="submit" className="btn-confirmar">Autenticar 🔑</button>
                </form>
                <button className="btn-voltar" style={{ marginTop: '15px' }} onClick={() => setPasso(1)}>Voltar ao Início</button>
              </div>
            ) : (
              <div className="painel-barbeiro-logado">
                <h2>Painel de Controle 💈</h2>
                
                <div className="filtros-barbeiro" style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginBottom: '20px' }}>
                  <button className={`btn-horario ${barbeiroPainel === 'Brendon' ? 'selecionado' : ''}`} style={{ flex: 1 }} onClick={() => setBarbeiroPainel('Brendon')}>Brendon</button>
                  <button className={`btn-horario ${barbeiroPainel === 'Lucas' ? 'selecionado' : ''}`} style={{ flex: 1 }} onClick={() => setBarbeiroPainel('Lucas')}>Lucas</button>
                </div>

                {/* 💵 DASHBOARD */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '20px' }}>
                  <div style={{ backgroundColor: '#1e1e1e', padding: '10px', borderRadius: '8px', border: '1px solid #333' }}>
                    <span style={{ fontSize: '10px', color: '#aaa' }}>Hoje 💵</span>
                    <h3 style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#2ed573' }}>R$ {faturamentoHoje}</h3>
                  </div>
                  <div style={{ backgroundColor: '#1e1e1e', padding: '10px', borderRadius: '8px', border: '1px solid #333' }}>
                    <span style={{ fontSize: '10px', color: '#aaa' }}>Mês 🗓️</span>
                    <h3 style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#1e90ff' }}>R$ {faturamentoMes}</h3>
                  </div>
                  <div style={{ backgroundColor: '#1e1e1e', padding: '10px', borderRadius: '8px', border: '1px solid #333' }}>
                    <span style={{ fontSize: '10px', color: '#aaa' }}>Clientes 👥</span>
                    <h3 style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#ffa502' }}>{clientesAtendidosMes}</h3>
                  </div>
                </div>

                {/* 🕒 LINHA DO TEMPO DIÁRIA */}
                <div style={{ backgroundColor: '#181818', padding: '15px', borderRadius: '10px', marginBottom: '20px', border: '1px solid #eccc68', textAlign: 'left' }}>
                  <h3 style={{ fontSize: '14px', color: '#eccc68', margin: '0 0 8px 0' }}>🗓️ Linha do Tempo da Agenda ({barbeiroPainel}):</h3>
                  <input type="date" className="input-data" value={dataFiltroPainel} onChange={(e) => setDataFiltroPainel(e.target.value)} style={{ marginBottom: '15px' }} />
                  
                  {linhaDoTempoHoje.length === 0 ? (
                    <p style={{ fontSize: '12px', color: '#ff4757', margin: 0 }}>😴 Dia marcado como folga para {barbeiroPainel}.</p>
                  ) : (
                    linhaDoTempoHoje.map((slot, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: slot.status === 'concluido' ? '#1b3b22' : slot.status === 'bloqueado' ? '#3a1515' : slot.tipo === 'Livre' ? '#1a1a1a' : '#222', padding: '10px 14px', borderRadius: '8px', marginBottom: '8px', borderLeft: slot.tipo === 'Fixo' ? '4px solid #ffa502' : slot.status === 'bloqueado' ? '4px solid #ff4757' : slot.tipo === 'Site' ? '4px solid #1e90ff' : '4px solid #444' }}>
                        <div>
                          <strong style={{ fontSize: '14px', color: '#fff' }}>{slot.horario}</strong> - <span style={{ fontSize: '13px', color: slot.tipo === 'Livre' ? '#666' : '#fff' }}>{slot.cliente}</span>
                          {slot.tipo !== 'Livre' && (<div style={{ fontSize: '10px', color: '#aaa', marginTop: '2px' }}>Tipo: {slot.tipo} {slot.item?.telefone ? `| Whats: ${slot.item.telefone}` : ''}</div>)}
                        </div>
                        <div>
                          {slot.tipo === 'Site' && slot.status !== 'concluido' && (
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button onClick={() => concluirAtendimento(slot.item)} style={{ backgroundColor: '#2ed573', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold' }}>Concluir 💵</button>
                              <button onClick={() => cancelarAgendamento(slot.item.id)} style={{ backgroundColor: '#ff4757', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>Desistiu ❌</button>
                            </div>
                          )}
                          {slot.tipo === 'Fixo' && (
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button onClick={() => concluirAtendimento({ cliente: slot.cliente, valor: precoCorteSugerido, horario: slot.horario })} style={{ backgroundColor: '#2ed573', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold' }}>Concluir 💵</button>
                              <button onClick={() => liberarHorarioFixo(slot.item)} style={{ backgroundColor: '#ff4757', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>Desistiu ❌</button>
                            </div>
                          )}
                          {slot.tipo === 'Bloqueio' && (
                            <button onClick={() => desbloquearHorarioManual(slot.item.id)} style={{ backgroundColor: '#2ed573', color: '#000', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold' }}>Liberar 🟢</button>
                          )}
                          {slot.status === 'concluido' && (<span style={{ fontSize: '10px', color: '#2ed573', fontWeight: 'bold' }}>✓ Concluído</span>)}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* 🛠️ GERENCIAR CLIENTES FIXOS (CONGELADOS O MÊS INTEIRO) */}
                <div style={{ backgroundColor: '#181818', padding: '15px', borderRadius: '10px', marginBottom: '20px', border: '1px solid #ffa502', textAlign: 'left' }}>
                  <h3 style={{ fontSize: '14px', color: '#ffa502', margin: '0 0 6px 0' }}>📌 Clientes Fixos (Horário Congelado)</h3>
                  <p style={{ fontSize: '11px', color: '#aaa', margin: '0 0 10px 0' }}>Adicione ou remova livremente os clientes fixos da semana:</p>
                  <form onSubmit={adicionarNovoFixo} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '15px' }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <select value={novoFixoDia} onChange={(e) => setNovoFixoDia(Number(e.target.value))} style={{ flex: 1, padding: '8px', borderRadius: '6px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '12px' }}>
                        <option value={0}>Domingo</option>
                        <option value={1}>Segunda</option>
                        <option value={2}>Terça</option>
                        <option value={3}>Quarta</option>
                        <option value={4}>Quinta</option>
                        <option value={5}>Sexta</option>
                        <option value={6}>Sábado</option>
                      </select>
                      <select value={novoFixoHorario} onChange={(e) => setNovoFixoHorario(e.target.value)} style={{ flex: 1, padding: '8px', borderRadius: '6px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '12px' }}>
                        {horariosParaSelectFixo.map(h => {
                          const fixoNoSlot = listaFixosNuvem.find(f => f.barbeiro === barbeiroPainel && f.diaSemana === Number(novoFixoDia) && f.horario === h)
                          return <option key={h} value={h} disabled={Boolean(fixoNoSlot)}>{h} {fixoNoSlot ? `(${fixoNoSlot.cliente})` : '🟢 Livre'}</option>
                        })}
                      </select>
                    </div>
                    <input type="text" placeholder="Nome do Cliente Fixo" value={novoFixoNome} onChange={(e) => setNovoFixoNome(e.target.value)} style={{ padding: '8px', borderRadius: '6px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '12px' }} />
                    <button type="submit" style={{ backgroundColor: '#ffa502', color: '#000', border: 'none', padding: '8px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '12px' }}>Congelar Horário Fixo ➕</button>
                  </form>

                  <div style={{ borderTop: '1px solid #333', paddingTop: '10px', marginBottom: '12px' }}>
                    <p style={{ fontSize: '11px', color: '#eccc68', fontWeight: 'bold', margin: '0 0 6px 0' }}>📋 Grade de {diasNomesMap[novoFixoDia]}:</p>
                    <div style={{ maxHeight: '160px', overflowY: 'auto' }}>
                      {quadroGeralFormDia.map((item, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: item.ocupado ? '#222' : '#1a1a1a', padding: '6px 10px', borderRadius: '4px', marginBottom: '4px', fontSize: '11px', borderLeft: item.ocupado ? '3px solid #ffa502' : '3px solid #2ed573' }}>
                          <span><strong style={{ color: item.ocupado ? '#ffa502' : '#2ed573' }}>{item.horario}</strong> - <span style={{ color: item.ocupado ? '#fff' : '#666' }}>{item.cliente}</span></span>
                          {item.idNuvem && (<button onClick={() => deletarFixoDefinitivo(item.idNuvem)} style={{ backgroundColor: '#ff4757', color: '#fff', border: 'none', padding: '2px 6px', borderRadius: '3px', cursor: 'pointer', fontSize: '10px' }}>Remover 🗑️</button>)}
                        </div>
                      ))}
                    </div>
                  </div>

                  {todosFixosDoBarbeiroPainel.length > 0 && (
                    <div style={{ borderTop: '1px solid #333', paddingTop: '10px' }}>
                      <p style={{ fontSize: '11px', color: '#aaa', fontWeight: 'bold', margin: '0 0 6px 0' }}>🗂️ Todos os Fixos Cadastrados ({todosFixosDoBarbeiroPainel.length}):</p>
                      <div style={{ maxHeight: '150px', overflowY: 'auto' }}>
                        {todosFixosDoBarbeiroPainel.map(f => (
                          <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#222', padding: '5px 8px', borderRadius: '4px', marginBottom: '4px', fontSize: '11px' }}>
                            <span><strong>{diasNomesMap[f.diaSemana].split('-')[0]} {f.horario}</strong> — {f.cliente}</span>
                            <button onClick={() => deletarFixoDefinitivo(f.id)} style={{ backgroundColor: '#ff4757', color: '#fff', border: 'none', padding: '2px 6px', borderRadius: '3px', cursor: 'pointer', fontSize: '10px' }}>Remover 🗑️</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* ⏰ HORÁRIOS DE FUNCIONAMENTO E FOLGAS DA SEMANA */}
                <div style={{ backgroundColor: '#181818', padding: '15px', borderRadius: '10px', marginBottom: '20px', border: '1px solid #1e90ff', textAlign: 'left' }}>
                  <h3 style={{ fontSize: '14px', color: '#1e90ff', margin: '0 0 6px 0' }}>⏰ Expediente, Folgas e Abertura da Agenda</h3>
                  <p style={{ fontSize: '11px', color: '#aaa', margin: '0 0 10px 0' }}>Configure quais dias trabalha e a hora que abre e fecha cada dia:</p>

                  <div style={{ backgroundColor: '#222', padding: '8px 10px', borderRadius: '6px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11px', color: '#fff' }}><strong>Liberação de Datas:</strong> {configPainelAtiva.liberarMesTodo ? 'Mês Todo Aberto' : 'Janela Qua/Dom 21h'}</span>
                    <button onClick={toggleModoAgendaLivre} style={{ backgroundColor: configPainelAtiva.liberarMesTodo ? '#2ed573' : '#eccc68', color: '#000', border: 'none', padding: '5px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
                      {configPainelAtiva.liberarMesTodo ? '🎄 Mês Livre ON' : 'Alternar 🔁'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {diasNomesMap.map((diaNome, idx) => {
                      const ehFolga = folgasBarbeiroPainel.includes(idx)
                      const faixa = horariosSemanaPainel[idx] || { abre: '09:00', fecha: '19:00' }
                      return (
                        <div key={idx} style={{ backgroundColor: '#222', padding: '8px 10px', borderRadius: '6px', borderLeft: ehFolga ? '3px solid #ff4757' : '3px solid #2ed573' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: ehFolga ? 0 : '6px' }}>
                            <strong style={{ fontSize: '12px', color: '#fff' }}>{diaNome}</strong>
                            <button onClick={() => toggleDiaFolga(idx)} style={{ backgroundColor: ehFolga ? '#ff4757' : '#2ed573', color: ehFolga ? '#fff' : '#000', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
                              {ehFolga ? '😴 Folga (Ativar)' : '✂️ Trabalha'}
                            </button>
                          </div>
                          {!ehFolga && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#ccc' }}>
                              <span>Abre:</span>
                              <select value={faixa.abre} onChange={(e) => atualizarHorarioDia(idx, 'abre', e.target.value)} style={{ flex: 1, padding: '4px', borderRadius: '4px', backgroundColor: '#181818', color: '#fff', border: '1px solid #444', fontSize: '11px' }}>
                                {OPCOES_HORA_ABERTURA.map(h => <option key={h} value={h}>{h}</option>)}
                              </select>
                              <span>Fecha:</span>
                              <select value={faixa.fecha} onChange={(e) => atualizarHorarioDia(idx, 'fecha', e.target.value)} style={{ flex: 1, padding: '4px', borderRadius: '4px', backgroundColor: '#181818', color: '#fff', border: '1px solid #444', fontSize: '11px' }}>
                                {OPCOES_HORA_FECHAMENTO.map(h => <option key={h} value={h}>{h}</option>)}
                              </select>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* 💰 GERENCIADOR DE SERVIÇOS, PREÇOS E PROMOÇÃO */}
                <div style={{ backgroundColor: '#181818', padding: '15px', borderRadius: '10px', marginBottom: '20px', border: '1px solid #2ed573', textAlign: 'left' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '6px' }}>
                    <h3 style={{ fontSize: '14px', color: '#2ed573', margin: 0 }}>💰 Serviços e Preços ({barbeiroPainel})</h3>
                    <button onClick={sincronizarPrecosParaTodos} style={{ backgroundColor: '#222', color: '#eccc68', border: '1px solid #eccc68', padding: '3px 7px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
                      Copiar p/ Ambos 📋
                    </button>
                  </div>

                  {/* Controle da Promoção de Terça e Quarta */}
                  <div style={{ backgroundColor: '#222', padding: '8px 10px', borderRadius: '6px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11px', color: '#eccc68' }}>
                      🔥 <strong>Promo Ter/Qua:</strong> {configPainelAtiva.promoAtiva ? `R$ ${configPainelAtiva.precoPromoCorte},00` : 'Desativada (Volta em Jan)'}
                    </span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {configPainelAtiva.promoAtiva && (
                        <button onClick={editarPrecoPromoCorte} style={{ backgroundColor: '#eccc68', color: '#000', border: 'none', padding: '3px 7px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>Valor ✏️</button>
                      )}
                      <button onClick={togglePromoCorte} style={{ backgroundColor: configPainelAtiva.promoAtiva ? '#2ed573' : '#ff4757', color: configPainelAtiva.promoAtiva ? '#000' : '#fff', border: 'none', padding: '3px 7px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
                        {configPainelAtiva.promoAtiva ? 'Ativa ✅' : 'Off ❌'}
                      </button>
                    </div>
                  </div>

                  <div style={{ maxHeight: '220px', overflowY: 'auto', marginBottom: '10px' }}>
                    {servicosBarbeiroPainel.map(serv => (
                      <div key={serv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#222', padding: '6px 10px', borderRadius: '4px', marginBottom: '4px', fontSize: '11px' }}>
                        <span><strong>{serv.nome}:</strong> R$ {serv.preco},00</span>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button onClick={() => { const p = prompt(`Novo preço para ${serv.nome}:`, serv.preco); if (p !== null && !isNaN(Number(p))) atualizarPrecoServico(serv.id, p) }} style={{ backgroundColor: '#eccc68', color: '#000', border: 'none', padding: '3px 7px', borderRadius: '3px', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold' }}>Mudar R$ ✏️</button>
                          <button onClick={() => removerServico(serv.id)} style={{ backgroundColor: '#ff4757', color: '#fff', border: 'none', padding: '3px 7px', borderRadius: '3px', cursor: 'pointer', fontSize: '10px' }}>🗑️</button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={adicionarNovoServico} style={{ display: 'flex', gap: '6px' }}>
                    <input type="text" placeholder="Novo Serviço" value={novoServicoNome} onChange={(e) => setNovoServicoNome(e.target.value)} style={{ flex: 2, padding: '6px', borderRadius: '4px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '11px' }} />
                    <input type="number" placeholder="R$" value={novoServicoPreco} onChange={(e) => setNovoServicoPreco(e.target.value)} style={{ flex: 1, padding: '6px', borderRadius: '4px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '11px' }} />
                    <button type="submit" style={{ backgroundColor: '#2ed573', color: '#000', border: 'none', padding: '6px 10px', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', fontSize: '11px' }}>+ Criar</button>
                  </form>
                </div>

                {/* 🚫 BLOQUEAR HORÁRIO ESPECÍFICO */}
                <div style={{ backgroundColor: '#181818', padding: '15px', borderRadius: '10px', marginBottom: '20px', border: '1px solid #ff4757', textAlign: 'left' }}>
                  <h3 style={{ fontSize: '14px', color: '#ff4757', margin: '0 0 8px 0' }}>🚫 Bloquear Horário Específico</h3>
                  <p style={{ fontSize: '11px', color: '#aaa', margin: '0 0 10px 0' }}>Feche um horário pontual no site (ex: almoço ou saída):</p>
                  <form onSubmit={bloquearHorarioBarbeiro} style={{ display: 'flex', gap: '6px' }}>
                    <input type="date" value={bloqueioData} onChange={e => setBloqueioData(e.target.value)} required style={{ flex: 1, padding: '6px', borderRadius: '4px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '11px' }} />
                    <select value={bloqueioHorario} onChange={e => setBloqueioHorario(e.target.value)} style={{ flex: 1, padding: '6px', borderRadius: '4px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '11px' }}>
                      {['06:00','07:00','08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00','22:00','23:00'].map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                    <button type="submit" style={{ backgroundColor: '#ff4757', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', fontSize: '11px' }}>Bloquear</button>
                  </form>
                </div>

                {/* 📸 GERENCIADOR DE FOTOS */}
                <div style={{ backgroundColor: '#181818', padding: '15px', borderRadius: '10px', marginBottom: '20px', border: '1px solid #eccc68', textAlign: 'left' }}>
                  <h3 style={{ fontSize: '14px', color: '#eccc68', margin: '0 0 8px 0' }}>📸 Galeria de Fotos</h3>
                  <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '10px' }}>
                    {galeriaBarbeiroPainel.map((foto, idx) => (
                      <div key={idx} style={{ position: 'relative', minWidth: '70px', textAlign: 'center' }}>
                        <img src={foto.src} alt={foto.legenda} style={{ width: '70px', height: '70px', objectFit: 'cover', borderRadius: '6px' }} />
                        <button onClick={() => removerFotoGaleria(idx)} style={{ position: 'absolute', top: '-5px', right: '-5px', backgroundColor: '#ff4757', color: '#fff', border: 'none', borderRadius: '50%', width: '18px', height: '18px', fontSize: '10px', cursor: 'pointer' }}>×</button>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={adicionarNovaFotoGaleria} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <input type="text" placeholder="Link da Imagem (URL ou /foto.jpeg)" value={novaFotoUrl} onChange={(e) => setNovaFotoUrl(e.target.value)} style={{ padding: '6px', borderRadius: '4px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '11px' }} />
                    <input type="text" placeholder="Legenda da Foto" value={novaFotoLegenda} onChange={(e) => setNovaFotoLegenda(e.target.value)} style={{ padding: '6px', borderRadius: '4px', backgroundColor: '#222', color: '#fff', border: '1px solid #444', fontSize: '11px' }} />
                    <button type="submit" style={{ backgroundColor: '#eccc68', color: '#000', border: 'none', padding: '6px 10px', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', fontSize: '11px' }}>+ Adicionar Foto</button>
                  </form>
                </div>

                <button className="btn-voltar" style={{ marginTop: '20px' }} onClick={() => { setAutenticado(false); setPasso(1); }}>Sair do Painel 🚪</button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}

export default App