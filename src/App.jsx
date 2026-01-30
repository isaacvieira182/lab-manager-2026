import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Calendar, 
  FlaskConical, 
  Atom, 
  ClipboardCheck, 
  Download, 
  Plus, 
  Trash2, 
  Edit2, 
  MoveRight, 
  MoveLeft,
  Save,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowLeft,
  MessageSquare,
  X,
  AlertTriangle,
  Archive,
  RotateCcw,
  ArrowRightLeft,
  History,
  BookOpen,
  ChevronDown,
  Cloud,
  Wifi,
  WifiOff
} from 'lucide-react';

// Importações do Firebase
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  setDoc, 
  onSnapshot 
} from 'firebase/firestore';

// --- Utilitários ---

const formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  // Ajuste de fuso horário simples para visualização correta da data salva
  const userTimezoneOffset = date.getTimezoneOffset() * 60000;
  const adjustedDate = new Date(date.getTime() + userTimezoneOffset);
  
  const options = { day: '2-digit', month: '2-digit', year: 'numeric' };
  return adjustedDate.toLocaleDateString('pt-BR', options);
};

// Gera uma cor consistente baseada no número/nome do grupo
const getGroupColor = (grupo) => {
  if (!grupo) return 'bg-gray-100 text-gray-600 border-gray-200';
  
  const colors = [
    'bg-red-100 text-red-700 border-red-200',
    'bg-orange-100 text-orange-700 border-orange-200',
    'bg-amber-100 text-amber-700 border-amber-200',
    'bg-lime-100 text-lime-700 border-lime-200',
    'bg-emerald-100 text-emerald-700 border-emerald-200',
    'bg-cyan-100 text-cyan-700 border-cyan-200',
    'bg-blue-100 text-blue-700 border-blue-200',
    'bg-indigo-100 text-indigo-700 border-indigo-200',
    'bg-violet-100 text-violet-700 border-violet-200',
    'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200',
    'bg-pink-100 text-pink-700 border-pink-200',
    'bg-rose-100 text-rose-700 border-rose-200',
  ];

  // Simples hash para escolher sempre a mesma cor para o mesmo grupo
  let hash = 0;
  for (let i = 0; i < grupo.length; i++) {
    hash = grupo.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

// --- Componentes ---

export default function LabManagerRecanto() {
  // --- Estados Globais ---
  const [user, setUser] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [activeTab, setActiveTab] = useState('turmas'); 
  const [subTabAlunos, setSubTabAlunos] = useState('ativos'); 
  const [subTabAtividades, setSubTabAtividades] = useState('Física'); 
  
  const [turmas, setTurmas] = useState([]);
  const [alunos, setAlunos] = useState([]);
  const [aulas, setAulas] = useState([]);
  const [entregas, setEntregas] = useState({}); 
  const [ocorrencias, setOcorrencias] = useState([]); 
  const [selectedTurmaId, setSelectedTurmaId] = useState(null);
  
  // Estado para Modais
  const [selectedAlunoForNotes, setSelectedAlunoForNotes] = useState(null);
  const [alunoToArchive, setAlunoToArchive] = useState(null); 
  const [alunoToTransfer, setAlunoToTransfer] = useState(null); 

  // --- Helpers de Ordenação ---
  const sortAlunos = (a, b) => {
    const groupCompare = (a.grupo || '').localeCompare(b.grupo || '', undefined, { numeric: true });
    if (groupCompare !== 0) return groupCompare;
    return a.nome.localeCompare(b.nome);
  };

  // --- Inicialização do Firebase e Sincronização ---
  
  useEffect(() => {
    // 1. Inicializar Firebase
    const firebaseConfig = {
  apiKey: "AIzaSyD...",
  authDomain: "labmanager...",
  projectId: "labmanager...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "..."
};
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    
    // 2. Autenticação Anônima
    const initAuth = async () => {
         if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
             await signInWithCustomToken(auth, __initial_auth_token);
         } else {
             await signInAnonymously(auth);
         }
    };
    initAuth();
    
    const unsubscribeAuth = onAuthStateChanged(auth, (u) => setUser(u));

    // Monitorar status da rede
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
        unsubscribeAuth();
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // 3. Conexão com Banco de Dados (Listeners)
  useEffect(() => {
    if (!user) return;

    const db = getFirestore();
    const appId = 'colegio-recanto-v1'; // Ou qualquer nome único que você queira
    
    // Caminho base para dados públicos (compartilhados)
    const basePath = `artifacts/${appId}/public/data`;

    // Listeners para sincronização em tempo real
    const unsubTurmas = onSnapshot(collection(db, basePath, 'turmas'), (snap) => {
        const loaded = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setTurmas(loaded);
        // Se a turma selecionada foi deletada remotamente, deselecionar
        if (selectedTurmaId && !loaded.find(t => t.id === selectedTurmaId)) {
            setSelectedTurmaId(null);
        }
    }, (error) => console.error("Erro turmas:", error));

    const unsubAlunos = onSnapshot(collection(db, basePath, 'alunos'), (snap) => {
        setAlunos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => console.error("Erro alunos:", error));

    const unsubAulas = onSnapshot(collection(db, basePath, 'aulas'), (snap) => {
        setAulas(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => console.error("Erro aulas:", error));

    const unsubOcorrencias = onSnapshot(collection(db, basePath, 'ocorrencias'), (snap) => {
        setOcorrencias(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => console.error("Erro ocorrencias:", error));

    // Entregas (Mapeamento especial)
    const unsubEntregas = onSnapshot(collection(db, basePath, 'entregas'), (snap) => {
        const map = {};
        snap.forEach(doc => {
            map[doc.id] = doc.data().status;
        });
        setEntregas(map);
    }, (error) => console.error("Erro entregas:", error));

    return () => {
        unsubTurmas();
        unsubAlunos();
        unsubAulas();
        unsubOcorrencias();
        unsubEntregas();
    };
  }, [user, selectedTurmaId]);


  // --- Funções de Escrita no Banco de Dados ---

  const getDbRef = () => {
    const db = getFirestore();
    const appId = 'colegio-recanto-v1'; // Ou qualquer nome único que você queira
    return { db, basePath: `artifacts/${appId}/public/data` };
  };

  const addTurma = async (nome) => {
    const { db, basePath } = getDbRef();
    const docRef = await addDoc(collection(db, basePath, 'turmas'), { nome });
    if (!selectedTurmaId) setSelectedTurmaId(docRef.id);
  };

  const removeTurma = async (id) => {
    if (confirm('Tem certeza? Isso apagará alunos e aulas desta turma.')) {
        const { db, basePath } = getDbRef();
        
        await deleteDoc(doc(db, basePath, 'turmas', id));
        
        const alunosToDelete = alunos.filter(a => a.turmaId === id);
        alunosToDelete.forEach(a => deleteDoc(doc(db, basePath, 'alunos', a.id)));
        
        const aulasToDelete = aulas.filter(a => a.turmaId === id);
        aulasToDelete.forEach(a => deleteDoc(doc(db, basePath, 'aulas', a.id)));

        if (selectedTurmaId === id) setSelectedTurmaId(null);
    }
  };

  const addAluno = async (nome, turmaId, bloco = 'A') => {
    const { db, basePath } = getDbRef();
    const newAlunoData = { 
      nome, 
      turmaId, 
      bloco, 
      grupo: '1',
      status: 'ativo'
    };
    const docRef = await addDoc(collection(db, basePath, 'alunos'), newAlunoData);
    return { id: docRef.id, ...newAlunoData };
  };

  const updateAluno = async (id, updates) => {
    const { db, basePath } = getDbRef();
    await updateDoc(doc(db, basePath, 'alunos', id), updates);
  };

  const moveAlunoBlock = async (aluno) => {
    const novoBloco = aluno.bloco === 'A' ? 'B' : 'A';
    await updateAluno(aluno.id, { bloco: novoBloco });
  };

  const archiveAluno = async (id, motivo) => {
    const dataSaida = new Date().toISOString();
    await updateAluno(id, { 
        status: 'inativo',
        motivoSaida: motivo,
        dataSaida: dataSaida
    });
    setAlunoToArchive(null);
  };

  const hardDeleteAluno = async (id) => {
    const { db, basePath } = getDbRef();
    await deleteDoc(doc(db, basePath, 'alunos', id));
    const ocToDelete = ocorrencias.filter(o => o.alunoId === id);
    ocToDelete.forEach(o => deleteDoc(doc(db, basePath, 'ocorrencias', o.id)));
    setAlunoToArchive(null);
  };

  const restoreAluno = async (id) => {
    await updateAluno(id, { status: 'ativo', motivoSaida: null, dataSaida: null });
  };

  const transferAluno = async (aluno, targetTurmaId) => {
    if (!targetTurmaId || targetTurmaId === aluno.turmaId) return;

    const turmaOrigem = turmas.find(t => t.id === aluno.turmaId);
    const turmaDestino = turmas.find(t => t.id === targetTurmaId);

    // 1. Arquivar na turma atual
    await archiveAluno(aluno.id, `Transferido para ${turmaDestino.nome}`);

    // 2. Criar novo aluno na turma destino
    const novoAluno = await addAluno(aluno.nome, targetTurmaId, aluno.bloco);
    
    // 3. Adicionar nota de origem no novo cadastro
    const dataHoje = new Date().toISOString();
    await addOcorrencia(novoAluno.id, `Aluno transferido de: ${turmaOrigem.nome}`, dataHoje.split('T')[0]);

    setAlunoToTransfer(null);
    alert(`Aluno transferido com sucesso para ${turmaDestino.nome}. O registro antigo foi arquivado.`);
  };

  const addAula = async (data, descricao, tipo = 'normal') => {
    if (!selectedTurmaId) return;
    const { db, basePath } = getDbRef();
    await addDoc(collection(db, basePath, 'aulas'), {
      turmaId: selectedTurmaId,
      data,
      descricao,
      tipo,
      temAtividade: true
    });
  };

  const deleteAula = async (id) => {
    const { db, basePath } = getDbRef();
    await deleteDoc(doc(db, basePath, 'aulas', id));
  };

  const toggleEntrega = async (aulaId, alunoId, status) => {
    const { db, basePath } = getDbRef();
    const docId = `${aulaId}_${alunoId}`;
    await setDoc(doc(db, basePath, 'entregas', docId), { status });
  };

  const addOcorrencia = async (alunoId, texto, data) => {
    const { db, basePath } = getDbRef();
    await addDoc(collection(db, basePath, 'ocorrencias'), {
        alunoId,
        texto,
        data
    });
  };

  const removeOcorrencia = async (id) => {
    const { db, basePath } = getDbRef();
    await deleteDoc(doc(db, basePath, 'ocorrencias', id));
  };

  // --- Processamento de Dados (Client-Side) ---

  // Cálculo de ocorrências de HOJE
  const ocorrenciasHoje = useMemo(() => {
    const today = new Date();
    // Ajuste para garantir YYYY-MM-DD local
    const offset = today.getTimezoneOffset();
    const localToday = new Date(today.getTime() - (offset * 60 * 1000));
    const todayString = localToday.toISOString().split('T')[0];

    return ocorrencias.filter(o => o.data === todayString);
  }, [ocorrencias]);

  const aulasDaTurma = useMemo(() => {
    if (!selectedTurmaId) return [];
    return aulas
      .filter(a => a.turmaId === selectedTurmaId)
      .sort((a, b) => new Date(a.data) - new Date(b.data));
  }, [aulas, selectedTurmaId]);

  const cronogramaProcessado = useMemo(() => {
    let rotationIndex = 0;
    return aulasDaTurma.map(aula => {
      let subjectA = '-';
      let subjectB = '-';
      
      if (aula.tipo === 'feriado') {
        subjectA = 'Sem Aula';
        subjectB = 'Sem Aula';
      } else if (aula.tipo === 'conjunta') {
        subjectA = 'Aula Conjunta';
        subjectB = 'Aula Conjunta';
        rotationIndex++; 
      } else {
        if (rotationIndex % 2 === 0) {
          subjectA = 'Física';
          subjectB = 'Química';
        } else {
          subjectA = 'Química';
          subjectB = 'Física';
        }
        rotationIndex++;
      }
      return { ...aula, subjectA, subjectB };
    });
  }, [aulasDaTurma]);

  const exportToCSV = (bloco) => {
    if (!selectedTurmaId) return;
    const turma = turmas.find(t => t.id === selectedTurmaId);
    const alunosBloco = alunos
      .filter(a => a.turmaId === selectedTurmaId && a.bloco === bloco && a.status !== 'inativo')
      .sort(sortAlunos);
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += `Relatório Bloco ${bloco} - Turma ${turma?.nome}\n`;
    csvContent += "Nome,Grupo,Bloco\n";
    
    alunosBloco.forEach(aluno => {
      csvContent += `${aluno.nome},${aluno.grupo},${aluno.bloco}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `lista_bloco_${bloco}_${turma?.nome}.csv`);
    document.body.appendChild(link);
    link.click();
  };

  // --- Modais ---

  const renderArchiveModal = () => {
    if (!alunoToArchive) return null;
    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden">
                <div className="p-4 bg-red-50 border-b border-red-100 flex items-center gap-3">
                    <Trash2 className="text-red-600" />
                    <h3 className="font-bold text-gray-800">Remover Aluno</h3>
                </div>
                <div className="p-6">
                    <p className="mb-4 text-gray-600">O que deseja fazer com <strong>{alunoToArchive.nome}</strong>?</p>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Motivo da Saída (para Arquivo)</label>
                            <input type="text" id="motivoArchive" placeholder="Ex: Transferido, Desistência" className="w-full p-2 border rounded" />
                        </div>
                        <button 
                            onClick={() => {
                                const motivo = document.getElementById('motivoArchive').value || 'Sem motivo especificado';
                                archiveAluno(alunoToArchive.id, motivo);
                            }}
                            className="w-full bg-indigo-600 text-white py-2 rounded font-medium hover:bg-indigo-700 flex items-center justify-center gap-2"
                        >
                            <Archive size={18} /> Arquivar (Manter Histórico)
                        </button>
                        <div className="relative flex py-2 items-center">
                            <div className="flex-grow border-t border-gray-200"></div>
                            <span className="flex-shrink-0 mx-4 text-gray-400 text-xs">OU</span>
                            <div className="flex-grow border-t border-gray-200"></div>
                        </div>
                        <button 
                            onClick={() => hardDeleteAluno(alunoToArchive.id)}
                            className="w-full bg-white border border-red-200 text-red-600 py-2 rounded font-medium hover:bg-red-50 flex items-center justify-center gap-2"
                        >
                            <X size={18} /> Excluir Permanentemente (Erro de Digitação)
                        </button>
                    </div>
                </div>
                <div className="bg-gray-50 p-3 text-right">
                    <button onClick={() => setAlunoToArchive(null)} className="text-gray-500 hover:text-gray-700 text-sm font-medium">Cancelar</button>
                </div>
            </div>
        </div>
    );
  };

  const renderTransferModal = () => {
    if (!alunoToTransfer) return null;
    const outrasTurmas = turmas.filter(t => t.id !== selectedTurmaId);
    
    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden">
                <div className="p-4 bg-blue-50 border-b border-blue-100 flex items-center gap-3">
                    <ArrowRightLeft className="text-blue-600" />
                    <h3 className="font-bold text-gray-800">Transferir de Turma</h3>
                </div>
                <div className="p-6">
                    <p className="mb-4 text-gray-600">Mover <strong>{alunoToTransfer.nome}</strong> para qual turma?</p>
                    {outrasTurmas.length === 0 ? (
                        <p className="text-center text-sm text-red-500 bg-red-50 p-2 rounded">Não existem outras turmas cadastradas para transferência.</p>
                    ) : (
                        <div className="space-y-4">
                            <select id="targetTurma" className="w-full p-2 border rounded bg-white">
                                {outrasTurmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                            </select>
                            <button 
                                onClick={() => {
                                    const targetId = document.getElementById('targetTurma').value;
                                    transferAluno(alunoToTransfer, targetId);
                                }}
                                className="w-full bg-blue-600 text-white py-2 rounded font-medium hover:bg-blue-700 flex items-center justify-center gap-2"
                            >
                                Confirmar Transferência
                            </button>
                        </div>
                    )}
                     <p className="mt-4 text-xs text-gray-400">
                        * O aluno será arquivado na turma atual e criado na nova turma. O histórico de ocorrências antigas permanecerá no arquivo desta turma.
                    </p>
                </div>
                <div className="bg-gray-50 p-3 text-right">
                    <button onClick={() => setAlunoToTransfer(null)} className="text-gray-500 hover:text-gray-700 text-sm font-medium">Cancelar</button>
                </div>
            </div>
        </div>
    );
  };

  const renderOcorrenciasModal = () => {
    if (!selectedAlunoForNotes) return null;

    const alunoOcorrencias = ocorrencias
        .filter(o => o.alunoId === selectedAlunoForNotes.id)
        .sort((a, b) => new Date(b.data) - new Date(a.data));

    const isArchived = selectedAlunoForNotes.status === 'inativo';

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className={`${isArchived ? 'bg-gray-600' : 'bg-indigo-600'} p-4 flex justify-between items-center`}>
                    <h3 className="text-white font-bold text-lg flex items-center gap-2">
                        {isArchived ? <Archive size={20} className="text-gray-300"/> : <AlertTriangle size={20} className="text-indigo-200" />}
                        {isArchived ? 'Histórico: ' : 'Ocorrências: '} {selectedAlunoForNotes.nome}
                    </h3>
                    <button onClick={() => setSelectedAlunoForNotes(null)} className="text-white/80 hover:text-white hover:bg-white/10 p-1 rounded transition-colors">
                        <X size={24} />
                    </button>
                </div>

                {!isArchived && (
                <div className="p-4 bg-gray-50 border-b border-gray-200">
                    <div className="space-y-3">
                        <div className="flex gap-2">
                             <input 
                                type="date" 
                                id="dataOcorrencia"
                                defaultValue={new Date().toISOString().split('T')[0]}
                                className="border border-gray-300 rounded p-2 text-sm w-36 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                            />
                            <input 
                                type="text" 
                                id="textoOcorrencia"
                                placeholder="Descreva a ocorrência..."
                                className="border border-gray-300 rounded p-2 text-sm flex-1 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                                onKeyDown={(e) => {
                                    if(e.key === 'Enter') {
                                        const data = document.getElementById('dataOcorrencia').value;
                                        const texto = e.target.value;
                                        if (texto && data) {
                                            addOcorrencia(selectedAlunoForNotes.id, texto, data);
                                            e.target.value = '';
                                        }
                                    }
                                }}
                            />
                        </div>
                        <button 
                            onClick={() => {
                                const dataInput = document.getElementById('dataOcorrencia');
                                const textoInput = document.getElementById('textoOcorrencia');
                                if (textoInput.value && dataInput.value) {
                                    addOcorrencia(selectedAlunoForNotes.id, textoInput.value, dataInput.value);
                                    textoInput.value = '';
                                }
                            }}
                            className="w-full bg-indigo-600 text-white py-2 rounded text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
                        >
                            <Plus size={16} /> Adicionar Registro
                        </button>
                    </div>
                </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-100/50">
                    {alunoOcorrencias.length === 0 && (
                        <div className="text-center py-8 text-gray-400 flex flex-col items-center">
                            <CheckCircle2 size={48} className="mb-2 text-gray-300" />
                            <p>Nenhum registro encontrado.</p>
                        </div>
                    )}
                    {alunoOcorrencias.map(oc => {
                        const dataObj = new Date(oc.data);
                        const userTimezoneOffset = dataObj.getTimezoneOffset() * 60000;
                        const adjustedDate = new Date(dataObj.getTime() + userTimezoneOffset);
                        
                        return (
                        <div key={oc.id} className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex gap-3 group">
                            <div className="flex flex-col items-center min-w-[60px] border-r border-gray-100 pr-3">
                                <span className="text-xs font-bold text-gray-500 uppercase">{adjustedDate.toLocaleString('pt-BR', { month: 'short' }).replace('.', '')}</span>
                                <span className="text-xl font-bold text-gray-800 leading-none">{adjustedDate.getDate()}</span>
                                <span className="text-[10px] text-gray-400">{adjustedDate.getFullYear()}</span>
                            </div>
                            <div className="flex-1">
                                <p className="text-gray-800 text-sm">{oc.texto}</p>
                            </div>
                            {!isArchived && (
                            <button 
                                onClick={() => removeOcorrencia(oc.id)}
                                className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity self-start"
                                title="Apagar registro"
                            >
                                <Trash2 size={16} />
                            </button>
                            )}
                        </div>
                    )})}
                </div>
            </div>
        </div>
    );
  };

  const TurmaBanner = () => {
    if (turmas.length === 0) {
        return (
            <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 mb-6 rounded-r-lg">
                <div className="flex items-center gap-2 text-yellow-800 font-bold mb-1">
                    <AlertTriangle size={20}/>
                    <span>Nenhuma turma encontrada</span>
                </div>
                <p className="text-yellow-700 text-sm">
                    Vá para a aba <strong>Turmas</strong> para criar seu primeiro cadastro.
                </p>
            </div>
        );
    }

    return (
        <div className="bg-indigo-50 border-l-4 border-indigo-500 p-4 mb-8 flex flex-col sm:flex-row justify-between items-center shadow-sm rounded-r-lg gap-4">
            <div className="flex-1 w-full max-w-md">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest block mb-1">Turma Ativa</span>
                <div className="relative">
                    <select 
                        value={selectedTurmaId || ''} 
                        onChange={(e) => setSelectedTurmaId(e.target.value)}
                        className="block w-full pl-0 pr-8 py-1 text-2xl font-bold text-indigo-900 bg-transparent border-none focus:ring-0 cursor-pointer hover:text-indigo-700 transition-colors appearance-none truncate"
                    >
                        <option value="" disabled>Selecione...</option>
                        {turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center text-indigo-600">
                        <ChevronDown size={20} />
                    </div>
                </div>
            </div>
             <div className="text-sm text-indigo-600 bg-white/60 px-4 py-2 rounded-full whitespace-nowrap shadow-sm border border-indigo-100">
                {selectedTurmaId ? (
                    <span className="font-medium flex items-center gap-2">
                        <Users size={16}/>
                        {alunos.filter(a => a.turmaId === selectedTurmaId && a.status !== 'inativo').length} alunos ativos
                    </span>
                ) : (
                    <span className="italic text-indigo-400">Nenhuma selecionada</span>
                )}
             </div>
        </div>
    );
  };

  const renderTurmas = () => (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
           Minhas Turmas
        </h2>
        <div className="flex gap-2 mb-6">
          <input 
            type="text" 
            id="novaTurma" 
            placeholder="Ex: 1º Ano A - 2024" 
            className="flex-1 p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <button 
            onClick={() => {
              const input = document.getElementById('novaTurma');
              if (input.value) {
                addTurma(input.value);
                input.value = '';
              }
            }}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"
          >
            <Plus size={18} /> Criar Turma
          </button>
        </div>

        <div className="grid gap-3">
          {turmas.map(turma => (
            <div 
              key={turma.id} 
              onClick={() => {
                  setSelectedTurmaId(turma.id);
              }}
              className={`p-4 rounded-lg border flex justify-between items-center cursor-pointer transition-all ${selectedTurmaId === turma.id ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500 shadow-md transform scale-[1.01]' : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'}`}
            >
              <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${selectedTurmaId === turma.id ? 'bg-indigo-500' : 'bg-gray-300'}`}></div>
                  <span className={`font-semibold text-lg ${selectedTurmaId === turma.id ? 'text-indigo-900' : 'text-gray-700'}`}>{turma.nome}</span>
                  {selectedTurmaId === turma.id && <span className="text-xs bg-indigo-200 text-indigo-800 px-2 py-0.5 rounded-full font-bold">Selecionada</span>}
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-500">
                  {alunos.filter(a => a.turmaId === turma.id && a.status !== 'inativo').length} alunos
                </span>
                <button 
                  onClick={(e) => { e.stopPropagation(); removeTurma(turma.id); }}
                  className="text-red-400 hover:text-red-600 p-2 hover:bg-red-50 rounded-full transition-colors"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
          {turmas.length === 0 && <p className="text-gray-400 text-center py-8">Nenhuma turma cadastrada.</p>}
        </div>
      </div>
    </div>
  );

  const renderAlunosList = (lista, isLeft, isActive) => {
      if (lista.length === 0) return <p className="text-center text-gray-400 text-sm py-4">Nenhum aluno neste bloco.</p>;

      return lista.map(aluno => {
        const numOcorrencias = ocorrencias.filter(o => o.alunoId === aluno.id).length;
        return (
            <div key={aluno.id} className={`bg-white p-3 rounded shadow-sm flex items-center group border-l-4 ${getGroupColor(aluno.grupo).replace('bg-', 'border-').split(' ')[2]}`}>
                {!isLeft && isActive && (
                <div className="flex items-center gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity mr-2">
                    <button onClick={() => moveAlunoBlock(aluno)} className="p-1 text-gray-400 hover:text-green-600" title="Mover para Bloco A">
                    <MoveLeft size={18} />
                    </button>
                </div>
                )}
                
                <div className={`flex-1 ${!isLeft ? 'text-right' : ''}`}>
                    {isActive ? (
                        <input 
                            type="text" 
                            value={aluno.nome}
                            onChange={(e) => updateAluno(aluno.id, { nome: e.target.value })}
                            className={`font-medium text-gray-700 w-full bg-transparent border-none focus:ring-0 p-0 ${!isLeft ? 'text-right' : ''}`}
                        />
                    ) : (
                        <span className="font-medium text-gray-600">{aluno.nome}</span>
                    )}
                    
                    <div className={`text-xs text-gray-500 flex items-center gap-1 mt-1 ${!isLeft ? 'justify-end' : ''}`}>
                        Grupo: 
                        <div className={`flex items-center`}>
                            {isActive ? (
                                <input 
                                    type="text" 
                                    className={`w-10 text-center focus:outline-none bg-transparent font-bold rounded px-1 ${getGroupColor(aluno.grupo)}`}
                                    value={aluno.grupo}
                                    onChange={(e) => updateAluno(aluno.id, { grupo: e.target.value })}
                                />
                            ) : (
                                <span className={`px-2 font-bold rounded ${getGroupColor(aluno.grupo)}`}>{aluno.grupo}</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-1 ml-2">
                    <button 
                        onClick={() => setSelectedAlunoForNotes(aluno)}
                        className={`p-1.5 rounded-full transition-colors relative ${numOcorrencias > 0 ? 'text-amber-500 hover:bg-amber-50' : 'text-gray-300 hover:text-indigo-500 hover:bg-indigo-50'}`}
                        title="Ocorrências / Anotações"
                    >
                        <MessageSquare size={18} />
                        {numOcorrencias > 0 && (
                            <span className="absolute -top-1 -right-1 bg-amber-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                                {numOcorrencias}
                            </span>
                        )}
                    </button>

                    {isActive && (
                        <div className={`flex items-center gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity`}>
                            <button 
                                onClick={() => setAlunoToTransfer(aluno)}
                                className="p-1 text-gray-300 hover:text-blue-500" 
                                title="Transferir de Turma"
                            >
                                <ArrowRightLeft size={16} />
                            </button>
                            
                            {isLeft && (
                                <button onClick={() => moveAlunoBlock(aluno)} className="p-1 text-gray-400 hover:text-blue-600" title="Mover para Bloco B">
                                    <MoveRight size={18} />
                                </button>
                            )}
                            
                            <button onClick={() => setAlunoToArchive(aluno)} className="p-1 text-gray-400 hover:text-red-500" title="Remover / Arquivar">
                                <Trash2 size={16} />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        );
      });
  };

  const renderAlunos = () => {
    const alunosTurma = alunos.filter(a => a.turmaId === selectedTurmaId);
    const alunosAtivos = alunosTurma.filter(a => a.status !== 'inativo');
    const alunosInativos = alunosTurma.filter(a => a.status === 'inativo');

    const lista = subTabAlunos === 'ativos' ? alunosAtivos : alunosInativos;
    
    const blocoA = lista.filter(a => a.bloco === 'A').sort(sortAlunos);
    const blocoB = lista.filter(a => a.bloco === 'B').sort(sortAlunos);

    return (
      <div className="space-y-6">
        <TurmaBanner />
        
        {selectedTurmaId && (
          <>
            {renderArchiveModal()}
            {renderTransferModal()}
            {renderOcorrenciasModal()}

            <div className="flex space-x-4 border-b border-gray-200 mb-6">
                <button 
                    onClick={() => setSubTabAlunos('ativos')}
                    className={`pb-2 px-4 font-medium text-sm border-b-2 transition-colors ${subTabAlunos === 'ativos' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                >
                    Alunos Ativos ({alunosAtivos.length})
                </button>
                <button 
                    onClick={() => setSubTabAlunos('arquivados')}
                    className={`pb-2 px-4 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${subTabAlunos === 'arquivados' ? 'border-gray-500 text-gray-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                >
                    <History size={16}/> Arquivo / Transferidos ({alunosInativos.length})
                </button>
            </div>
            
            {subTabAlunos === 'ativos' && (
                <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex gap-2">
                <input 
                    id="novoAluno"
                    type="text" 
                    placeholder="Nome do Novo Aluno..." 
                    className="flex-1 p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            addAluno(e.target.value, selectedTurmaId, 'A');
                            e.target.value = '';
                        }
                    }}
                />
                <button 
                    onClick={() => {
                    const input = document.getElementById('novoAluno');
                    if (input.value) {
                        addAluno(input.value, selectedTurmaId, 'A');
                        input.value = '';
                    }
                    }}
                    className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                >
                    <Plus size={18} /> Adicionar
                </button>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className={`${subTabAlunos === 'ativos' ? 'bg-blue-50 border-blue-200' : 'bg-gray-100 border-gray-200'} p-4 rounded-xl border`}>
                <div className={`flex justify-between items-center mb-4 border-b pb-2 ${subTabAlunos === 'ativos' ? 'border-blue-200' : 'border-gray-200'}`}>
                <h3 className={`font-bold flex items-center gap-2 ${subTabAlunos === 'ativos' ? 'text-blue-800' : 'text-gray-600'}`}>
                    <Atom size={20} /> Bloco A {subTabAlunos === 'arquivados' && '(Histórico)'}
                </h3>
                <div className="flex gap-2">
                    <span className={`text-sm font-mono px-2 py-1 rounded ${subTabAlunos === 'ativos' ? 'bg-blue-200 text-blue-800' : 'bg-gray-200 text-gray-600'}`}>{blocoA.length}</span>
                    {subTabAlunos === 'ativos' && (
                        <button onClick={() => exportToCSV('A')} className="text-blue-600 hover:text-blue-800" title="Exportar CSV">
                            <Download size={18} />
                        </button>
                    )}
                </div>
                </div>
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {renderAlunosList(blocoA, true, subTabAlunos === 'ativos')}
                </div>
            </div>

            <div className={`${subTabAlunos === 'ativos' ? 'bg-green-50 border-green-200' : 'bg-gray-100 border-gray-200'} p-4 rounded-xl border`}>
                <div className={`flex justify-between items-center mb-4 border-b pb-2 ${subTabAlunos === 'ativos' ? 'border-green-200' : 'border-gray-200'}`}>
                <h3 className={`font-bold flex items-center gap-2 ${subTabAlunos === 'ativos' ? 'text-green-800' : 'text-gray-600'}`}>
                    <FlaskConical size={20} /> Bloco B {subTabAlunos === 'arquivados' && '(Histórico)'}
                </h3>
                <div className="flex gap-2">
                    <span className={`text-sm font-mono px-2 py-1 rounded ${subTabAlunos === 'ativos' ? 'bg-green-200 text-green-800' : 'bg-gray-200 text-gray-600'}`}>{blocoB.length}</span>
                    {subTabAlunos === 'ativos' && (
                        <button onClick={() => exportToCSV('B')} className="text-green-600 hover:text-green-800" title="Exportar CSV">
                            <Download size={18} />
                        </button>
                    )}
                </div>
                </div>
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {renderAlunosList(blocoB, false, subTabAlunos === 'ativos')}
                </div>
            </div>
            </div>

            {subTabAlunos === 'arquivados' && (
                <div className="mt-8 bg-yellow-50 border border-yellow-200 rounded p-4 text-sm text-yellow-800">
                    <p><strong>Nota:</strong> Alunos arquivados não aparecem nas listas de chamada, mas seus históricos de ocorrências e notas são preservados. Para restaurar um aluno, entre em contato com o administrador ou recrie o cadastro.</p>
                    <div className="mt-2 grid gap-2">
                        {alunosInativos.map(aluno => (
                            <div key={aluno.id} className="flex justify-between border-b border-yellow-100 py-1">
                                <span>{aluno.nome}</span>
                                <div className="flex items-center gap-4">
                                    <span className="italic">{aluno.motivoSaida}</span>
                                    <span className="text-xs font-mono">{formatDate(aluno.dataSaida)}</span>
                                    <button onClick={() => restoreAluno(aluno.id)} className="text-blue-600 hover:underline flex items-center gap-1"><RotateCcw size={12}/> Restaurar</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
          </>
        )}
      </div>
    );
  };

  const renderCronograma = () => {
    return (
      <div className="space-y-6">
        <TurmaBanner />

        {selectedTurmaId && (
        <>
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                <h3 className="font-bold text-gray-800 mb-4">Adicionar Data de Aula</h3>
                <div className="flex flex-wrap gap-3 items-end">
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-semibold text-gray-500 uppercase">Data</label>
                        <input type="date" id="dataAula" className="p-2 border rounded focus:border-blue-500 outline-none" />
                    </div>
                    <div className="flex flex-col gap-1 flex-1 min-w-[200px]">
                        <label className="text-xs font-semibold text-gray-500 uppercase">Descrição / Tópico</label>
                        <input type="text" id="descAula" placeholder="Ex: Estequiometria / Leis de Newton" className="p-2 border rounded focus:border-blue-500 outline-none w-full" />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-semibold text-gray-500 uppercase">Tipo</label>
                        <select id="tipoAula" className="p-2 border rounded bg-white focus:border-blue-500 outline-none">
                            <option value="normal">Normal (Rotação)</option>
                            <option value="feriado">Feriado/Sem Aula</option>
                            <option value="conjunta">Aula Conjunta (A+B)</option>
                        </select>
                    </div>
                    <button 
                        onClick={() => {
                            const data = document.getElementById('dataAula').value;
                            const desc = document.getElementById('descAula').value;
                            const tipo = document.getElementById('tipoAula').value;
                            if (data && desc) {
                                addAula(data, desc, tipo);
                                document.getElementById('descAula').value = '';
                            }
                        }}
                        className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 font-medium"
                    >
                        Agendar
                    </button>
                </div>
            </div>

            <div className="overflow-hidden bg-white rounded-lg shadow border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Data</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Descrição</th>
                            <th className="px-6 py-3 text-center text-xs font-bold text-blue-600 uppercase tracking-wider bg-blue-50">Bloco A</th>
                            <th className="px-6 py-3 text-center text-xs font-bold text-green-600 uppercase tracking-wider bg-green-50">Bloco B</th>
                            <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Ações</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {cronogramaProcessado.map((aula) => (
                            <tr key={aula.id} className={aula.tipo === 'feriado' ? 'bg-gray-50 opacity-75' : ''}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                    {formatDate(aula.data)}
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-700">
                                    {aula.descricao}
                                    {aula.tipo === 'feriado' && <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">Feriado</span>}
                                    {aula.tipo === 'conjunta' && <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">Conjunta</span>}
                                </td>
                                <td className={`px-6 py-4 whitespace-nowrap text-sm text-center font-bold ${aula.subjectA === 'Física' ? 'text-blue-600' : aula.subjectA === 'Química' ? 'text-green-600' : 'text-gray-400'}`}>
                                    {aula.subjectA}
                                </td>
                                <td className={`px-6 py-4 whitespace-nowrap text-sm text-center font-bold ${aula.subjectB === 'Física' ? 'text-blue-600' : aula.subjectB === 'Química' ? 'text-green-600' : 'text-gray-400'}`}>
                                    {aula.subjectB}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                    <button onClick={() => deleteAula(aula.id)} className="text-red-600 hover:text-red-900">Excluir</button>
                                </td>
                            </tr>
                        ))}
                        {cronogramaProcessado.length === 0 && (
                            <tr>
                                <td colSpan="5" className="px-6 py-8 text-center text-gray-400">Nenhuma aula agendada.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </>
        )}
      </div>
    );
  };

  const renderAtividades = () => {
    // Filtrar apenas aulas válidas com atividade
    const aulasValidas = cronogramaProcessado.filter(a => a.tipo !== 'feriado' && a.temAtividade);
    
    // Filtrar apenas alunos ATIVOS para a chamada
    const alunosAtivos = alunos.filter(a => a.turmaId === selectedTurmaId && a.status !== 'inativo');

    const alunosA = alunosAtivos
      .filter(a => a.bloco === 'A')
      .sort(sortAlunos);

    const alunosB = alunosAtivos
      .filter(a => a.bloco === 'B')
      .sort(sortAlunos);

    const renderRows = (listaAlunos) => {
        let lastGroup = null;
        let colorToggle = false;

        return listaAlunos.map(aluno => {
            const isNewGroup = aluno.grupo !== lastGroup;
            if (isNewGroup) {
                colorToggle = !colorToggle; 
                lastGroup = aluno.grupo;
            }

            const rowBackground = colorToggle ? 'bg-white' : 'bg-gray-50';
            const groupColorClass = getGroupColor(aluno.grupo);

            return (
                <tr key={aluno.id} className={`${rowBackground} hover:bg-gray-100 transition-colors ${isNewGroup ? 'border-t-2 border-gray-100' : ''}`}>
                    <td className={`px-4 py-2 text-sm font-medium text-gray-900 sticky left-0 z-10 border-r ${rowBackground}`}>
                        <div className="flex items-center gap-3">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${groupColorClass}`}>
                                {aluno.grupo}
                            </span>
                            <span>{aluno.nome}</span>
                        </div>
                    </td>
                    <td className="px-2 py-2 text-xs text-center font-mono text-gray-500">
                        {aluno.bloco}
                    </td>
                    {aulasValidas.map(aula => {
                        const status = entregas[`${aula.id}_${aluno.id}`] || 'pendente';
                        const subjectForStudent = aluno.bloco === 'A' ? aula.subjectA : aula.subjectB;
                        
                        const isVisible = subjectForStudent === subTabAtividades || subjectForStudent === 'Aula Conjunta';

                        if (!isVisible) {
                            return (
                                <td key={aula.id} className="px-2 py-2 text-center border-l border-gray-100 bg-gray-50/50">
                                    <span className="text-[10px] text-gray-300 select-none">-</span>
                                </td>
                            );
                        }

                        return (
                            <td key={aula.id} className="px-2 py-2 text-center border-l border-gray-100">
                                <div className="flex justify-center gap-1">
                                    <button 
                                        onClick={() => toggleEntrega(aula.id, aluno.id, 'entregue')}
                                        className={`p-1 rounded-full transition-transform hover:scale-110 ${status === 'entregue' ? 'bg-green-500 text-white shadow-sm' : 'bg-gray-100 text-gray-300 hover:bg-green-100'}`}
                                        title="Entregue no prazo"
                                    >
                                        <CheckCircle2 size={16} />
                                    </button>
                                    <button 
                                        onClick={() => toggleEntrega(aula.id, aluno.id, 'atraso')}
                                        className={`p-1 rounded-full transition-transform hover:scale-110 ${status === 'atraso' ? 'bg-yellow-500 text-white shadow-sm' : 'bg-gray-100 text-gray-300 hover:bg-yellow-100'}`}
                                        title="Entregue com atraso"
                                    >
                                        <Clock size={16} />
                                    </button>
                                    <button 
                                        onClick={() => toggleEntrega(aula.id, aluno.id, 'pendente')}
                                        className={`p-1 rounded-full transition-transform hover:scale-110 ${status === 'pendente' ? 'bg-red-50 text-red-400' : 'bg-gray-100 text-gray-300'}`}
                                        title="Pendente"
                                    >
                                        <AlertCircle size={16} />
                                    </button>
                                </div>
                            </td>
                        );
                    })}
                </tr>
            );
        });
    };

    return (
        <div className="space-y-6">
            <TurmaBanner />
            
            {selectedTurmaId ? (
                aulasValidas.length === 0 ? (
                    <div className="text-center p-10 text-gray-500 bg-white rounded-lg shadow border border-gray-200">
                        Nenhuma aula com atividade cadastrada ainda. Adicione aulas no Cronograma.
                    </div>
                ) : (
                <>
                    <div className="flex space-x-4 border-b border-gray-200 mb-6">
                        <button 
                            onClick={() => setSubTabAtividades('Física')}
                            className={`pb-2 px-4 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${subTabAtividades === 'Física' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                        >
                            <Atom size={18} /> Física
                        </button>
                        <button 
                            onClick={() => setSubTabAtividades('Química')}
                            className={`pb-2 px-4 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${subTabAtividades === 'Química' ? 'border-green-500 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                        >
                            <FlaskConical size={18} /> Química
                        </button>
                    </div>

                    <div className="overflow-x-auto bg-white rounded-lg shadow border border-gray-200">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider sticky left-0 bg-gray-50 z-20 w-48 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">Aluno</th>
                                    <th className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider w-16">Bloco</th>
                                    {aulasValidas.map(aula => (
                                        <th key={aula.id} className="px-2 py-3 text-center text-xs font-medium text-gray-700 tracking-wider min-w-[100px] border-l border-gray-200">
                                            <div>{formatDate(aula.data)}</div>
                                            <div className="font-normal text-gray-400 text-[10px] truncate max-w-[100px]">{aula.descricao}</div>
                                            <div className="flex justify-center gap-2 mt-1">
                                                <span className="text-[9px] px-1 bg-blue-100 text-blue-800 rounded">A: {aula.subjectA[0]}</span>
                                                <span className="text-[9px] px-1 bg-green-100 text-green-800 rounded">B: {aula.subjectB[0]}</span>
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {/* Header Bloco A */}
                                {alunosA.length > 0 && (
                                    <tr className="bg-blue-50">
                                        <td colSpan={2 + aulasValidas.length} className="px-4 py-2 text-sm font-bold text-blue-800 sticky left-0 z-10 bg-blue-50 border-b border-blue-100">
                                            Bloco A
                                        </td>
                                    </tr>
                                )}
                                {renderRows(alunosA)}

                                {/* Header Bloco B */}
                                {alunosB.length > 0 && (
                                    <tr className="bg-green-50">
                                        <td colSpan={2 + aulasValidas.length} className="px-4 py-2 text-sm font-bold text-green-800 sticky left-0 z-10 bg-green-50 border-b border-green-100 border-t border-gray-300">
                                            Bloco B
                                        </td>
                                    </tr>
                                )}
                                {renderRows(alunosB)}
                            </tbody>
                        </table>
                    </div>
                </>
            )) : null}
        </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-100 text-gray-800 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
                <div className="flex items-center gap-2">
                    <div className="bg-indigo-600 text-white p-2 rounded-lg">
                        <FlaskConical size={24} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-gray-900 leading-tight">LabManager</h1>
                        <p className="text-xs text-gray-500">Colégio Recanto - Labs Integrados</p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium transition-colors ${user && isOnline ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {user && isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}
                        {user && isOnline ? 'Online & Sincronizado' : 'Offline / Desconectado'}
                    </div>
                </div>
            </div>
        </div>
        
        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-2">
            <nav className="flex space-x-8 -mb-px">
                <button 
                    onClick={() => setActiveTab('turmas')}
                    className={`pb-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${activeTab === 'turmas' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                >
                    <Edit2 size={16} /> Turmas
                </button>
                <button 
                    onClick={() => setActiveTab('alunos')}
                    className={`pb-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${activeTab === 'alunos' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                >
                    <Users size={16} /> Alunos & Grupos
                </button>
                <button 
                    onClick={() => setActiveTab('cronograma')}
                    className={`pb-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${activeTab === 'cronograma' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                >
                    <Calendar size={16} /> Cronograma & Rotação
                </button>
                <button 
                    onClick={() => setActiveTab('atividades')}
                    className={`pb-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${activeTab === 'atividades' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                >
                    <ClipboardCheck size={16} /> Entregas & Atividades
                </button>
            </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Aviso de Ocorrências Hoje */}
        {ocorrenciasHoje.length > 0 && (
            <div className="bg-orange-50 border-l-4 border-orange-500 p-4 mb-6 rounded-r shadow-sm flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <AlertCircle className="text-orange-500 mt-0.5" size={20} />
                <div>
                    <h4 className="font-bold text-orange-800 text-sm">Atenção: Ocorrências Hoje</h4>
                    <p className="text-orange-700 text-sm">
                        Existem <strong>{ocorrenciasHoje.length}</strong> novas ocorrências registradas na data de hoje ({new Date().toLocaleDateString('pt-BR')}).
                    </p>
                </div>
            </div>
        )}

        {activeTab === 'turmas' && renderTurmas()}
        {activeTab === 'alunos' && renderAlunos()}
        {activeTab === 'cronograma' && renderCronograma()}
        {activeTab === 'atividades' && renderAtividades()}
      </main>

    </div>
  );
}