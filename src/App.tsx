import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, reauthenticateWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, onSnapshot, query, deleteDoc, updateDoc, addDoc, writeBatch } from 'firebase/firestore';

const DEFAULT_CATEGORIES = [
  { id: 'income_salary', type: 'income', name: 'Salário', archived: false },
  { id: 'income_extra', type: 'income', name: 'Renda extra', archived: false },
  { id: 'income_investments', type: 'income', name: 'Investimentos', archived: false },
  { id: 'income_sales', type: 'income', name: 'Vendas', systemKey: 'sales', archived: false },
  { id: 'income_refund', type: 'income', name: 'Reembolso', archived: false },
  { id: 'income_other', type: 'income', name: 'Outros', archived: false },
  { id: 'expense_housing', type: 'expense', name: 'Moradia', archived: false },
  { id: 'expense_food', type: 'expense', name: 'Alimentação', archived: false },
  { id: 'expense_transport', type: 'expense', name: 'Transporte', archived: false },
  { id: 'expense_health', type: 'expense', name: 'Saúde', archived: false },
  { id: 'expense_education', type: 'expense', name: 'Educação', archived: false },
  { id: 'expense_leisure', type: 'expense', name: 'Lazer', archived: false },
  { id: 'expense_bills', type: 'expense', name: 'Contas e serviços', archived: false },
  { id: 'expense_shopping', type: 'expense', name: 'Compras', archived: false },
  { id: 'expense_taxes', type: 'expense', name: 'Impostos', archived: false },
  { id: 'expense_other', type: 'expense', name: 'Outros', archived: false }
];

const normalizeCategoryName = (value: string) => String(value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
const isSalesCategory = (category: any) => Boolean(category?.systemKey === 'sales' || category?.categorySystemKey === 'sales' || category?.id === 'income_sales' || category?.categoryId === 'income_sales' || (!category?.categoryId && category?.category === 'Vendas') || category === 'Vendas');

// --- Auto-Injeção do Tailwind CSS e Configuração do Modo Escuro ---
if (typeof document !== 'undefined' && !document.getElementById('tailwind-script')) {
  const configScript = document.createElement('script');
  configScript.innerHTML = `tailwind.config = { darkMode: 'class' }`;
  document.head.appendChild(configScript);
  
  const script = document.createElement('script');
  script.id = 'tailwind-script';
  script.src = 'https://cdn.tailwindcss.com';
  document.head.appendChild(script);
}

// --- Inicialização do Firebase ---
const firebaseConfig = {
  apiKey: "AIzaSyBBM1n7doAL_Hn7sN7Da0e-Mz05SYKVW2A",
  authDomain: "reisfinance.firebaseapp.com",
  projectId: "reisfinance",
  storageBucket: "reisfinance.firebasestorage.app",
  messagingSenderId: "85211553400",
  appId: "1:85211553400:web:c1db7faeb9ad97cac1d78d"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Ícones (SVGs inline) ---
const Icons = {
  Home: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
  MoreHorizontal: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>,
  Tag: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41 11 3.83V3H4v7h.83l9.58 9.59a2 2 0 0 0 2.83 0l3.35-3.35a2 2 0 0 0 0-2.83Z"/><circle cx="7.5" cy="7.5" r=".5"/></svg>,
  Plus: ({ size = 24, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  CreditCard: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>,
  Calendar: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  Users: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  Trash: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>,
  Edit: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  CheckCircle: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>,
  Message: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>,
  Cloud: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>,
  Wallet: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>,
  Settings: ({ size = 24, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>,
  Download: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>,
  Upload: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>,
  TrendingUp: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
  Refresh: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>,
  ChevronDown: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>,
  ChevronUp: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>,
  Filter: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>,
  Check: ({ size = 16, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  QrCode: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
  Sun: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>,
  Moon: ({ size = 20, className = "" }: any) => <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
};

// --- Gerador Oficial de PIX BR Code (Copia e Cola) ---
const generatePixPayload = (pixKey: string, amount: number, merchantName: string = 'Recebedor') => {
  const formatLen = (id: string, value: string) => {
      const valStr = String(value);
      return id + String(valStr.length).padStart(2, '0') + valStr;
  };
  const cleanName = merchantName.normalize('NFD').replace(/[\u0300-\u036f]/g, "").substring(0, 25).trim();
  const payloadFormat = formatLen('00', '01');
  const gui = formatLen('00', 'br.gov.bcb.pix');
  const key = formatLen('01', pixKey);
  const merchantAccount = formatLen('26', gui + key);
  const merchantCategory = formatLen('52', '0000');
  const currency = formatLen('53', '986');
  const amountStr = amount ? formatLen('54', amount.toFixed(2)) : '';
  const country = formatLen('58', 'BR');
  const name = formatLen('59', cleanName || 'Recebedor');
  const city = formatLen('60', 'Cidade');
  const additionalData = formatLen('62', formatLen('05', '***'));
  
  let payload = payloadFormat + merchantAccount + merchantCategory + currency + amountStr + country + name + city + additionalData + '6304';
  
  let crc = 0xFFFF;
  for (let i = 0; i < payload.length; i++) {
      crc ^= payload.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
          if ((crc & 0x8000) !== 0) crc = (crc << 1) ^ 0x1021;
          else crc = crc << 1;
      }
  }
  const crcStr = (crc & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
  return payload + crcStr;
};

// --- Funções de Formatação ---
const formatCurrencyInput = (value: number | string): string => {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  const numberValue = Number(digits) / 100;
  return numberValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });
};

const formatCurrencyEntry = (value: number | string, maskEnabled: boolean): string => {
  if (maskEnabled) return formatCurrencyInput(value);
  return String(value || '').replace(/[^\d,.-]/g, '');
};

const formatCurrencyValueForEntry = (value: number | string, maskEnabled: boolean): string => {
  const amount = Number(value) || 0;
  if (maskEnabled) return formatCurrencyInput(Math.round(amount * 100));
  return amount === 0 ? '' : amount.toFixed(2).replace('.', ',');
};

const parseCurrencyToNumber = (formattedValue: string, maskEnabled = true): number => {
  const text = String(formattedValue || '').trim();
  if (maskEnabled) {
    const digits = text.replace(/\D/g, '');
    return digits ? Number(digits) / 100 : 0;
  }
  let normalized = text.replace(/[^\d,.-]/g, '');
  if (normalized.includes(',')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  }
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : 0;
};

const formatBRL = (value: number | string): string => {
  return (Number(value) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const parseLocalDate = (value: any): Date => {
  const dateText = String(value || '');
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  if (dateOnlyMatch) {
    return new Date(Number(dateOnlyMatch[1]), Number(dateOnlyMatch[2]) - 1, Number(dateOnlyMatch[3]), 12);
  }
  return new Date(value || NaN);
};

const formatLocalDate = (value: any): string => {
  if (!value) return '-';
  const date = parseLocalDate(value);
  return isNaN(date.getTime()) ? '-' : date.toLocaleDateString('pt-BR');
};

const getLocalDateInputValue = (): string => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

// --- Lista Estática Inteligente para Autocomplete (B3) ---
const POPULAR_TICKERS = ["AAPL34", "ABEV3", "ALOS3", "ARZZ3", "ASAI3", "AZUL4", "B3SA3", "BBAS3", "BBDC3", "BBDC4", "BBSE3", "BPAC11", "BRAP4", "BRFS3", "BRKM5", "CCRO3", "CIEL3", "CMIG4", "COGN3", "CPFE3", "CPLE6", "CRFB3", "CSAN3", "CSNA3", "CVCB3", "CYRE3", "ELET3", "ELET6", "EMBR3", "ENEV3", "ENGI11", "EQTL3", "EZTC3", "FLRY3", "GGBR4", "GOAU4", "GOLL4", "HAPV3", "HGLG11", "HYPE3", "IGTI11", "IRBR3", "ITSA4", "ITUB4", "JBSS3", "KLBN11", "KNRI11", "LREN3", "LWSA3", "MGLU3", "MRFG3", "MRVE3", "MULT3", "MXRF11", "NTCO3", "PCAR3", "PETR3", "PETR4", "PETZ3", "PRIO3", "RADL3", "RAIL3", "RDOR3", "RENT3", "RRRP3", "SANB11", "SBSP3", "SIMH3", "SLCE3", "SOMA3", "SUZB3", "TAEE11", "TIMS3", "TOTS3", "UGPA3", "USIM5", "VALE3", "VAMO3", "VBBR3", "VILG11", "VISC11", "VIVT3", "WEGE3", "XPLG11", "XPML11", "YDUQ3"];

// --- Modal da Calculadora Rápida ---
const CalculatorModal = ({ isOpen, onClose, onApply }: { isOpen: boolean; onClose: () => void; onApply: (val: number) => void }) => {
  const [display, setDisplay] = useState('0');
  const [history, setHistory] = useState('');

  const handleNum = (num: string) => {
    if (num === ',') {
      if (display === 'Erro') setDisplay('0,');
      else if (!display.includes(',')) setDisplay(display === '0' ? '0,' : display + ',');
      return;
    }
    if (display === '0' || display === 'Erro') setDisplay(num);
    else setDisplay(display + num);
  };
  const handleOp = (op: string) => {
    setHistory(previous => {
      const trimmed = previous.trimEnd();
      if (display === '0' && ['+', '-', '×', '÷'].some(symbol => trimmed.endsWith(symbol))) return `${trimmed.slice(0, -1)}${op} `;
      return `${previous}${display} ${op} `;
    });
    setDisplay('0');
  };
  const handleClear = () => { setDisplay('0'); setHistory(''); };
  const handleBackspace = () => setDisplay(display === 'Erro' ? '0' : display.length > 1 ? display.slice(0, -1) : '0');
  const handleCalculate = () => {
    try {
      const fullExpression = (history + display).replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.');
      const sanitized = fullExpression.replace(/[^0-9+\-*/.]/g, '');
      const calcResult = Function(`'use strict'; return (${sanitized})`)();
      if (!isFinite(calcResult) || isNaN(calcResult)) setDisplay('Erro');
      else { setDisplay(String(Math.round(calcResult * 100) / 100).replace('.', ',')); setHistory(''); }
    } catch { setDisplay('Erro'); }
  };
  const handleApply = () => {
    let finalValue = parseFloat(display.replace(',', '.'));
    if (isNaN(finalValue)) finalValue = 0;
    onApply(finalValue);
    onClose();
  };

  useEffect(() => {
    if (isOpen) {
      setDisplay('0');
      setHistory('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyboardInput = (event: KeyboardEvent) => {
      const key = event.key;
      if (/^[0-9]$/.test(key)) handleNum(key);
      else if (key === ',' || key === '.') handleNum(',');
      else if (key === '+' || key === '-') handleOp(key);
      else if (key === '*' || key.toLowerCase() === 'x') handleOp('×');
      else if (key === '/') handleOp('÷');
      else if (key === 'Enter' || key === '=') handleCalculate();
      else if (key === 'Backspace') handleBackspace();
      else if (key === 'Delete') handleClear();
      else if (key === 'Escape') onClose();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', handleKeyboardInput);
    return () => window.removeEventListener('keydown', handleKeyboardInput);
  }, [isOpen, display, history, onClose, handleNum, handleOp, handleCalculate, handleBackspace, handleClear]);

  if (!isOpen) return null;

  const btnClass = "h-11 rounded-xl font-semibold text-lg flex items-center justify-center active:scale-95 transition-all select-none";

  return createPortal(
    <div className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[9999] overflow-y-auto flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 w-full max-w-xs rounded-2xl p-5 shadow-2xl border border-gray-100 dark:border-gray-700">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-gray-800 dark:text-gray-100 text-sm flex items-center gap-1"><span>🧮</span> Calculadora</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 font-bold px-2 py-1">✕</button>
        </div>
        <div className="bg-gray-100 dark:bg-gray-900/50 rounded-xl p-3 mb-4 text-right">
          <div className="text-xs text-gray-400 h-4 font-mono overflow-x-auto whitespace-nowrap">{history}</div>
          <div className="text-2xl font-bold text-gray-800 dark:text-gray-100 font-mono overflow-x-auto whitespace-nowrap">{display}</div>
          <div className="mt-1 text-[10px] text-gray-400">Teclado: números, + − * /, Enter, Backspace, Esc</div>
        </div>
        <div className="grid grid-cols-4 gap-2 mb-4">
          <button type="button" onClick={handleClear} className={`${btnClass} bg-red-100 dark:bg-red-900/30 text-red-600 hover:bg-red-200 dark:hover:bg-red-800/50`}>C</button>
          <button type="button" onClick={handleBackspace} className={`${btnClass} bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600`}>⌫</button>
          <button type="button" onClick={() => handleOp('÷')} className={`${btnClass} bg-blue-100 dark:bg-blue-900/30 text-blue-600 hover:bg-blue-200 dark:hover:bg-blue-800/50`}>÷</button>
          <button type="button" onClick={() => handleOp('×')} className={`${btnClass} bg-blue-100 dark:bg-blue-900/30 text-blue-600 hover:bg-blue-200 dark:hover:bg-blue-800/50`}>×</button>
          <button type="button" onClick={() => handleNum('7')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>7</button>
          <button type="button" onClick={() => handleNum('8')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>8</button>
          <button type="button" onClick={() => handleNum('9')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>9</button>
          <button type="button" onClick={() => handleOp('-')} className={`${btnClass} bg-blue-100 dark:bg-blue-900/30 text-blue-600 hover:bg-blue-200 dark:hover:bg-blue-800/50`}>-</button>
          <button type="button" onClick={() => handleNum('4')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>4</button>
          <button type="button" onClick={() => handleNum('5')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>5</button>
          <button type="button" onClick={() => handleNum('6')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>6</button>
          <button type="button" onClick={() => handleOp('+')} className={`${btnClass} bg-blue-100 dark:bg-blue-900/30 text-blue-600 hover:bg-blue-200 dark:hover:bg-blue-800/50`}>+</button>
          <button type="button" onClick={() => handleNum('1')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>1</button>
          <button type="button" onClick={() => handleNum('2')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>2</button>
          <button type="button" onClick={() => handleNum('3')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>3</button>
          <button type="button" onClick={handleCalculate} className={`${btnClass} row-span-2 bg-blue-600 text-white hover:bg-blue-700 h-[96px]`}>=</button>
          <button type="button" onClick={() => handleNum('0')} className={`${btnClass} col-span-2 bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>0</button>
          <button type="button" onClick={() => handleNum(',')} className={`${btnClass} bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600`}>,</button>
        </div>
        <button type="button" onClick={handleApply} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-semibold shadow-md text-sm">Aplicar Valor</button>
      </div>
    </div>,
    document.body
  );
};



const AIAssistantModal = ({ user, onClose }: { user: any; onClose: () => void }) => {
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantMessages, setAssistantMessages] = useState<any[]>([]);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState('');
  const [assistantRemaining, setAssistantRemaining] = useState<number | null>(null);
  const [assistantSheetLoadingQuestion, setAssistantSheetLoadingQuestion] = useState('');
  const assistantMessagesContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = assistantMessagesContainerRef.current;
    if (container) container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [assistantMessages, assistantLoading, assistantError]);

  const sendAssistantMessage = async (event?: any, presetQuestion?: string) => {
    if (event?.preventDefault) event.preventDefault();
    const question = String(presetQuestion || assistantInput || '').trim();
    if (!question || !user || assistantLoading) return;
    const history = assistantMessages.slice(-8);
    const nextMessages = [...assistantMessages, { role: 'user', content: question }];
    setAssistantMessages(nextMessages);
    setAssistantInput('');
    setAssistantError('');
    setAssistantLoading(true);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: JSON.stringify({ question, history })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const code = String(result.code || 'UNKNOWN_ERROR');
        const messages: Record<string, string> = {
          INVALID_QUESTION: 'A pergunta está vazia ou excede o limite de 1.000 caracteres.',
          UNAUTHORIZED: 'Sua sessão expirou. Saia e entre novamente.',
          AI_DISABLED: 'Habilite o uso de IA em Configurações para continuar.',
          USER_LIMIT: 'Você atingiu o limite de perguntas por enquanto. Tente novamente mais tarde.',
          GEMINI_RATE_LIMIT: 'A cota gratuita da IA está temporariamente esgotada. Tente novamente mais tarde.',
          MISSING_API_KEY: 'A chave da API do Gemini não foi encontrada neste ambiente da Vercel.',
          TRANSACTIONS_READ_ERROR: 'Não foi possível ler seus lançamentos no Firebase.',
          QUOTA_STORAGE_ERROR: 'Não foi possível registrar o limite de uso do assistente.',
          QUOTA_CONFLICT: 'Houve uma disputa ao registrar o uso. Tente novamente.',
          GEMINI_AUTH_ERROR: 'O Gemini recusou a chave da API. Confira a variável GEMINI_API_KEY na Vercel.',
          GEMINI_MODEL_UNAVAILABLE: 'O modelo Gemini configurado não está disponível.',
          GEMINI_REQUEST_FAILED: 'O Gemini não conseguiu processar esta pergunta agora.',
          GEMINI_UNAVAILABLE: 'O serviço Gemini está temporariamente indisponível.',
          GEMINI_INTERNAL_ERROR: 'O Gemini retornou um erro interno, mesmo após uma tentativa automática de repetição.',
          EMPTY_RESPONSE: 'O Gemini retornou uma resposta vazia.',
          GEMINI_OUTPUT_TRUNCATED: 'A resposta ultrapassou o limite de geração. Tente novamente com uma pergunta mais específica.',
          SHEETS_AUTH_REQUIRED: 'Autorize o acesso solicitado ao Google Drive usando a mesma conta Google do app.',
          SHEETS_PERMISSION_DENIED: 'O Google recusou a criação. Confira se a API Google Sheets está habilitada e se a autorização foi concedida.',
          SHEETS_CREATE_FAILED: 'Não foi possível criar a planilha no Google Sheets.',
          SHEETS_WRITE_FAILED: 'A planilha foi criada, mas não foi possível preencher os lançamentos.',
          INVALID_SHEETS_REQUEST: 'Não foi possível identificar o mês do relatório.'
        };
        throw new Error((messages[code] || 'Não foi possível gerar a resposta.') + ' (código: ' + code + (result.providerStatus ? ', HTTP Gemini ' + result.providerStatus : '') + (result.providerModel ? ', modelo ' + result.providerModel : '') + ')');
      }
      setAssistantMessages([...nextMessages, { role: 'model', content: String(result.answer || 'Não consegui gerar uma resposta para esta pergunta.'), sourceQuestion: question }]);
      if (typeof result.remainingToday === 'number') setAssistantRemaining(result.remainingToday);
    } catch (error: any) {
      setAssistantError(error?.message || 'Falha ao consultar o assistente.');
    } finally {
      setAssistantLoading(false);
    }
  };

  const createAssistantSpreadsheet = async (question: string) => {
    if (!user || assistantSheetLoadingQuestion) return;
    setAssistantSheetLoadingQuestion(question);
    setAssistantError('');
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive.file');
      provider.addScope('email');
      const authResult = await reauthenticateWithPopup(user, provider);
      const googleCredential = GoogleAuthProvider.credentialFromResult(authResult);
      if (!googleCredential?.accessToken) throw new Error('SHEETS_AUTH_REQUIRED');

      const idToken = await user.getIdToken();
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: JSON.stringify({ action: 'createSpreadsheet', question, accessToken: googleCredential.accessToken })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages: Record<string, string> = {
          AI_DISABLED: 'Habilite o uso de IA em Configurações para continuar.',
          SHEETS_AUTH_REQUIRED: 'A autorização do Google não corresponde à conta usada no app ou não incluiu a permissão necessária.',
          SHEETS_PERMISSION_DENIED: 'A API Google Sheets não está habilitada ou a permissão foi recusada.',
          SHEETS_CREATE_FAILED: 'O Google não conseguiu criar a planilha.',
          SHEETS_WRITE_FAILED: 'O Google não conseguiu preencher a planilha.',
          INVALID_SHEETS_REQUEST: 'Não foi possível identificar o mês dos lançamentos.'
        };
        throw new Error(messages[String(result.code || '')] || 'Não foi possível criar a planilha no Google Sheets.');
      }
      const periodLabel = String(result.month || '').split('-').reverse().join('/');
      setAssistantMessages(messages => [...messages, {
        role: 'model',
        content: 'Planilha de ' + periodLabel + ' criada com ' + Number(result.rowCount || 0) + ' lançamentos.',
        spreadsheetUrl: result.url
      }]);
    } catch (error: any) {
      const code = String(error?.code || error?.message || '');
      console.warn('Google Sheets authorization failed', { code });
      if (code === 'auth/popup-closed-by-user') {
        setAssistantError('A janela do Google foi fechada antes de concluir. Tente novamente e aceite a permissão para criar a planilha.');
      } else if (code === 'auth/cancelled-popup-request') {
        setAssistantError('Já existe outra janela de autorização aberta. Conclua ou feche essa janela e tente novamente.');
      } else if (code === 'auth/popup-blocked') {
        setAssistantError('O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente novamente.');
      } else if (code === 'auth/unauthorized-domain') {
        setAssistantError('Este domínio ainda não está autorizado para login no Firebase. Adicione o domínio do preview aos domínios autorizados.');
      } else {
        setAssistantError((error?.message || 'Falha ao criar a planilha.') + (code ? ' (código: ' + code + ')' : ''));
      }
    } finally {
      setAssistantSheetLoadingQuestion('');
    }
  };

  return createPortal(
        <div className="fixed inset-0 z-[10000] overflow-hidden bg-black/60 p-2 sm:p-4 dark:bg-black/80 animate-fadeIn">
          <div className="flex h-full items-start justify-center overflow-y-auto overscroll-contain sm:items-center" style={{ WebkitOverflowScrolling: 'touch' }}>
            <section role="dialog" aria-modal="true" aria-labelledby="assistant-title" className="my-auto flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-800">
              <header className="flex items-center justify-between border-b border-gray-200 p-4 dark:border-gray-700">
                <div>
                  <h2 id="assistant-title" className="flex items-center gap-2 font-bold text-gray-800 dark:text-gray-100">
                    <span className="text-blue-600 dark:text-blue-400">✦</span> Assistente financeiro
                  </h2>
                  <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">Somente leitura • Analisa lançamentos dos últimos 12 meses</p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => { setAssistantMessages([]); setAssistantError(''); }} className="rounded-lg px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-900/30">Nova conversa</button>
                  <button type="button" onClick={() => onClose()} aria-label="Fechar assistente" className="px-2 py-1 font-bold text-gray-400">✕</button>
                </div>
              </header>
              <div className="flex min-h-0 flex-1 flex-col">
                <div ref={assistantMessagesContainerRef} className="min-h-[180px] flex-1 space-y-3 overflow-y-auto p-4">
                  {assistantMessages.length === 0 && <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900 dark:bg-blue-900/20 dark:text-blue-100">
                    <p className="font-semibold">Olá! Posso analisar seus lançamentos e preparar resumos.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={assistantLoading} onClick={() => sendAssistantMessage(undefined, 'Faça um resumo das minhas receitas e despesas do mês atual.')} className="rounded-full border border-blue-200 bg-white px-3 py-1.5 text-xs hover:bg-blue-100 disabled:opacity-50 dark:border-blue-800 dark:bg-gray-800 dark:hover:bg-blue-900/40">Resumo do mês atual</button>
                      <button type="button" disabled={assistantLoading} onClick={() => sendAssistantMessage(undefined, 'Compare minhas receitas e despesas dos últimos três meses.')} className="rounded-full border border-blue-200 bg-white px-3 py-1.5 text-xs hover:bg-blue-100 disabled:opacity-50 dark:border-blue-800 dark:bg-gray-800 dark:hover:bg-blue-900/40">Comparar 3 meses</button>
                      <button type="button" disabled={assistantLoading} onClick={() => sendAssistantMessage(undefined, 'Quais foram minhas maiores despesas e em quais categorias?')} className="rounded-full border border-blue-200 bg-white px-3 py-1.5 text-xs hover:bg-blue-100 disabled:opacity-50 dark:border-blue-800 dark:bg-gray-800 dark:hover:bg-blue-900/40">Maiores despesas</button>
                    </div>
                    <p className="mt-3 text-[10px] text-blue-800/70 dark:text-blue-200/70">Limite: até 10 perguntas por dia e 100 por mês.</p>
                  </div>}
                  {assistantMessages.map((message: any, index: number) => (
                    <div key={index} className={message.role === 'user' ? 'ml-auto max-w-[90%] rounded-2xl rounded-br-sm bg-blue-600 px-4 py-3 text-sm text-white' : 'mr-auto max-w-[95%] rounded-2xl rounded-bl-sm bg-gray-100 px-4 py-3 text-sm text-gray-800 dark:bg-gray-700 dark:text-gray-100'}>
                      <p className="whitespace-pre-wrap">{message.content}</p>
                      {message.spreadsheetUrl && <a href={message.spreadsheetUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-blue-700 underline dark:text-blue-300">Abrir planilha no Google Sheets</a>}
                      {message.role === 'model' && message.sourceQuestion && <div className="mt-3 border-t border-gray-300 pt-2 dark:border-gray-600">
                        <button type="button" disabled={Boolean(assistantSheetLoadingQuestion) || assistantLoading} onClick={() => createAssistantSpreadsheet(message.sourceQuestion)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60">
                          {assistantSheetLoadingQuestion === message.sourceQuestion ? 'Criando planilha...' : 'Criar planilha no Google Sheets'}
                        </button>
                        <p className="mt-1 text-[10px] opacity-70">Será criada na mesma conta Google, após a autorização.</p>
                      </div>}
                    </div>
                  ))}
                  {assistantLoading && <div className="mr-auto rounded-2xl bg-gray-100 px-4 py-3 text-sm text-gray-500 dark:bg-gray-700 dark:text-gray-300">Analisando seus lançamentos...</div>}
                  {assistantError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-900/30 dark:text-red-300">{assistantError}</p>}
                </div>
                <form onSubmit={sendAssistantMessage} className="border-t border-gray-200 p-3 dark:border-gray-700">
                  {assistantRemaining !== null && <p className="mb-2 text-right text-[10px] text-gray-500 dark:text-gray-400">{assistantRemaining} perguntas restantes hoje</p>}
                  <div className="flex items-end gap-2">
                    <textarea value={assistantInput} onChange={event => setAssistantInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendAssistantMessage(event); } }} maxLength={1000} rows={2} lang="pt-BR" spellCheck={false} placeholder="Pergunte sobre receitas, despesas ou cobranças..." className="max-h-28 min-h-12 flex-1 resize-y rounded-xl border border-gray-300 bg-white p-3 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                    <button type="submit" disabled={assistantLoading || !assistantInput.trim()} className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{assistantLoading ? '...' : 'Enviar'}</button>
                  </div>
                  <p className="mt-2 text-[10px] text-gray-400">A IA pode interpretar os dados incorretamente. Confira valores importantes nos lançamentos.</p>
                </form>
              </div>
            </section>
          </div>
        </div>,
        document.body
  );
};
export default function FinanceApp() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);
  const [investments, setInvestments] = useState<any[]>([]);
  const [salesHistory, setSalesHistory] = useState<any[]>([]);
  const [investmentProceeds, setInvestmentProceeds] = useState<any[]>([]);
  const [personSettlements, setPersonSettlements] = useState<any[]>([]);

  const [user, setUser] = useState<any>(null);
  const [currencyMaskEnabled, setCurrencyMaskEnabled] = useState(true);
  const [personSettlementEnabled, setPersonSettlementEnabled] = useState(false);
  const [aiAssistantEnabled, setAiAssistantEnabled] = useState(false);
  const [planningBasis, setPlanningBasis] = useState<'purchase' | 'invoiceDue'>('purchase');
  const [planningBudgets, setPlanningBudgets] = useState<Record<string, any>>({});
  const [planningSelectedMonth, setPlanningSelectedMonth] = useState(() => getLocalDateInputValue().slice(0, 7));
  const [planningCalendarYear, setPlanningCalendarYear] = useState(() => Number(getLocalDateInputValue().slice(0, 4)) || new Date().getFullYear());
  const [planningCalendarOpen, setPlanningCalendarOpen] = useState(false);
  const [planningDraft, setPlanningDraft] = useState<any>({ expenseLimits: {}, incomeGoals: {} });
  const [planningSaveBusy, setPlanningSaveBusy] = useState(false);
  const [planningMessage, setPlanningMessage] = useState('');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [loginError, setLoginError] = useState('');

  // --- MODO ESCURO ---
  const [isDarkMode, setIsDarkMode] = useState(() => {
     if (typeof window !== 'undefined') return localStorage.getItem('theme') === 'dark';
     return false;
  });
  
  useEffect(() => {
    const theme = isDarkMode ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', isDarkMode);
    document.body.classList.toggle('dark', isDarkMode);
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.body.style.colorScheme = theme;
    localStorage.setItem('theme', theme);
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    setIsDarkMode(current => !current);
  };

  // --- Estados de Memória (Persistência dos Filtros nas Abas) ---
  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const [filtersColl, setFiltersColl] = useState({ month: [currentMonthStr], person: ['all'], status: 'all', description: '' });
  const [collectionSortDirection, setCollectionSortDirection] = useState<'asc' | 'desc'>('asc');
  const [invoiceSortDirection, setInvoiceSortDirection] = useState<'asc' | 'desc'>('asc');
  const [isExportingInvoicesToSheets, setIsExportingInvoicesToSheets] = useState(false);
  const [invoiceExportSheetUrl, setInvoiceExportSheetUrl] = useState('');
  const [invoiceExportError, setInvoiceExportError] = useState('');
  const filtersCollDraftRef = useRef({ month: [currentMonthStr], person: ['all'], status: 'all', description: '' });
  useEffect(() => {
    const savedPlan = planningBudgets[planningSelectedMonth] || {};
    const toDisplay = (value: any) => value === undefined || value === null || value === '' ? '' : formatCurrencyValueForEntry(value, currencyMaskEnabled);
    setPlanningDraft({
      expenseLimits: Object.fromEntries(Object.entries(savedPlan.expenseLimits || {}).map(([id, value]) => [id, toDisplay(value)])),
      incomeGoals: Object.fromEntries(Object.entries(savedPlan.incomeGoals || {}).map(([id, value]) => [id, toDisplay(value)]))
    });
    setPlanningMessage('');
  }, [planningBudgets, planningSelectedMonth, currencyMaskEnabled]);

  const defaultHistoryFilters = { dateBasis: 'invoice', dateMode: 'month', month: 'all', exactDate: '', type: 'all', person: 'all', methodId: 'all', unpaidOnly: true, description: '' };
  const [filtersHist, setFiltersHist] = useState(defaultHistoryFilters);
  const filtersHistDraftRef = useRef(defaultHistoryFilters);

  // --- Listas Inteligentes de Memória (Autocomplete) ---
  const allDescriptions = Array.from(new Set((transactions || []).map(t => {
      let d = String(t?.desc || '');
      d = d.replace(/\s\(\d+\/\d+\)$/, ''); 
      d = d.replace(/\s\(Mês\s\d+\)$/, ''); 
      return d.trim();
  }))).filter(Boolean).sort() as string[];
  
  const allSplitNames = Array.from(new Set((transactions || []).flatMap(t => t?.splits?.map((s: any) => String(s?.name || '')) || []))).filter(Boolean).sort() as string[];
  const allSettlementPeople = Array.from(new Set([...personSettlements.map((entry: any) => String(entry.person || '').trim()), ...transactions.filter((tx: any) => tx.isPersonSettlement).map((tx: any) => String(tx.settlementPerson || '').trim())].filter(Boolean))).sort((a: string, b: string) => a.localeCompare(b, 'pt-BR'));
  const allBuyerNames = Array.from(new Set([
    ...allSplitNames,
    ...(transactions || []).flatMap(t => t?.saleBuyers?.map((buyer: any) => String(buyer?.name || '').trim()) || [])
  ])).filter(Boolean).sort() as string[];
  const allBrokers = Array.from(new Set((investments || []).map((i: any) => String(i?.broker || '')))).filter(Boolean).sort() as string[];
  const allOwnedTickers = Array.from(new Set((investments || []).map((i: any) => String(i?.ticker || '').toUpperCase()))).filter(Boolean) as string[];
  const mergedTickersForSearch = Array.from(new Set([...allOwnedTickers, ...POPULAR_TICKERS])).sort() as string[];

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthChecking(false);
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setLoginError('');
    const provider = new GoogleAuthProvider();
    try { await signInWithPopup(auth, provider); } 
    catch (error) { console.error("Erro no login:", error); setLoginError("Erro ao fazer login. Tente novamente."); }
  };

  const handleLogout = () => signOut(auth);

  useEffect(() => {
    if (!user) {
      setCurrencyMaskEnabled(true);
      setPersonSettlementEnabled(false);
      setAiAssistantEnabled(false);
      setPlanningBasis('purchase');
      setPlanningBudgets({});
      setPlanningDraft({ expenseLimits: {}, incomeGoals: {} });
      setAssistantOpen(false);
      return;
    }
    const preferencesRef = doc(db, 'users', user.uid, 'settings', 'preferences');
    return onSnapshot(preferencesRef, snapshot => {
      const preference = snapshot.data()?.currencyMaskEnabled;
      const settlementPreference = snapshot.data()?.personSettlementEnabled;
      const assistantPreference = snapshot.data()?.aiAssistantEnabled;
      const savedPlanningBasis = snapshot.data()?.planningBasis;
      if (typeof preference === 'boolean') setCurrencyMaskEnabled(preference);
      if (typeof settlementPreference === 'boolean') setPersonSettlementEnabled(settlementPreference);
      if (savedPlanningBasis === 'purchase' || savedPlanningBasis === 'invoiceDue') setPlanningBasis(savedPlanningBasis);
      setAiAssistantEnabled(assistantPreference === true);
    }, console.error);
  }, [user]);

  const savePersonSettlementPreference = async (enabled: boolean) => {
    setPersonSettlementEnabled(enabled);
    if (!user) return;
    try { await setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { personSettlementEnabled: enabled }, { merge: true }); }
    catch (err) { console.error('Erro ao salvar preferência de acertos entre pessoas', err); }
  };

  const saveAiAssistantPreference = async (enabled: boolean) => {
    setAiAssistantEnabled(enabled);
    if (!enabled) {
      setAssistantOpen(false);
    }
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { aiAssistantEnabled: enabled }, { merge: true });
    } catch (err) {
      console.error('Erro ao salvar preferência do assistente de IA', err);
      setAiAssistantEnabled(!enabled);
    }
  };


  const savePlanningBasis = async (basis: 'purchase' | 'invoiceDue') => {
    const previous = planningBasis;
    setPlanningBasis(basis);
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { planningBasis: basis }, { merge: true });
    } catch (err) {
      console.error('Erro ao salvar período do planejamento', err);
      setPlanningBasis(previous);
    }
  };

  const saveCurrencyMaskPreference = async (enabled: boolean) => {
    setCurrencyMaskEnabled(enabled);
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { currencyMaskEnabled: enabled }, { merge: true });
    } catch (err) {
      console.error('Erro ao salvar preferência de máscara monetária', err);
    }
  };

  useEffect(() => {
    if (!user) {
      setPlanningBudgets({});
      return;
    }
    return onSnapshot(query(collection(db, 'users', user.uid, 'financialPlans')), snapshot => {
      const plans: Record<string, any> = {};
      snapshot.docs.forEach(planDoc => { plans[planDoc.id] = planDoc.data(); });
      setPlanningBudgets(plans);
    }, error => console.error('Erro ao carregar planejamento financeiro', error));
  }, [user]);

  useEffect(() => {
    if (!user) { setCategories([]); return; }
    setCategories([]);

    const txQuery = query(collection(db, 'users', user.uid, 'transactions'));
    const unsubscribeTxs = onSnapshot(txQuery, (snapshot) => {
      const txs: any[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      txs.sort((a, b) => new Date(b?.date || 0).getTime() - new Date(a?.date || 0).getTime());
      setTransactions(txs);
      setIsLoading(false);
    }, console.error);

    const categoriesQuery = query(collection(db, 'users', user.uid, 'categories'));
    let categorySeedStarted = false;
    const unsubscribeCategories = onSnapshot(categoriesQuery, snapshot => {
      if (snapshot.empty) {
        const seededCategories = DEFAULT_CATEGORIES.map(category => ({ ...category }));
        setCategories(seededCategories);
        if (!categorySeedStarted) {
          categorySeedStarted = true;
          const batch = writeBatch(db);
          seededCategories.forEach(category => batch.set(doc(db, 'users', user.uid, 'categories', category.id), { ...category, createdAt: new Date().toISOString() }));
          batch.commit().catch(error => console.error('Erro ao inicializar categorias', error));
        }
        return;
      }
      const loadedCategories = snapshot.docs.map(categoryDoc => ({ id: categoryDoc.id, ...categoryDoc.data() }));
      const loadedIds = new Set(loadedCategories.map((category: any) => category.id));
      const missingDefaults = DEFAULT_CATEGORIES.filter(category => !loadedIds.has(category.id));
      if (missingDefaults.length && !categorySeedStarted) {
        categorySeedStarted = true;
        const batch = writeBatch(db);
        missingDefaults.forEach(category => batch.set(doc(db, 'users', user.uid, 'categories', category.id), { ...category, createdAt: new Date().toISOString() }));
        batch.commit().catch(error => console.error('Erro ao completar categorias padrão', error));
      }
      setCategories([...loadedCategories, ...missingDefaults]);
    }, console.error);

    const cardsQuery = query(collection(db, 'users', user.uid, 'cards'));
    const unsubscribeCards = onSnapshot(cardsQuery, (snapshot) => {
      setCards(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, console.error);

    const invQuery = query(collection(db, 'users', user.uid, 'investments'));
    const unsubscribeInv = onSnapshot(invQuery, (snapshot) => {
      setInvestments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, console.error);

    const salesQuery = query(collection(db, 'users', user.uid, 'salesHistory'));
    const unsubscribeSales = onSnapshot(salesQuery, (snapshot) => {
      const sales: any[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      sales.sort((a, b) => new Date(b?.saleDate || 0).getTime() - new Date(a?.saleDate || 0).getTime());
      setSalesHistory(sales);
    }, console.error);

    const proceedsQuery = query(collection(db, 'users', user.uid, 'investmentProceeds'));
    const unsubscribeProceeds = onSnapshot(proceedsQuery, (snapshot) => {
      setInvestmentProceeds(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, console.error);

    const settlementsQuery = query(collection(db, 'users', user.uid, 'personSettlements'));
    const unsubscribeSettlements = onSnapshot(settlementsQuery, (snapshot) => {
      const entries = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      entries.sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')));
      setPersonSettlements(entries);
    }, console.error);

    return () => { unsubscribeTxs(); unsubscribeCategories(); unsubscribeCards(); unsubscribeInv(); unsubscribeSales(); unsubscribeProceeds(); unsubscribeSettlements(); };
  }, [user]);

  const handleDeleteDoc = async (id: string) => {
    if (!user || !window.confirm('Deseja excluir este lançamento?')) return;
    try { await deleteDoc(doc(db, 'users', user.uid, 'transactions', id)); } 
    catch(e) { console.error(e) }
  };

  // ==========================================
  // COMPONENTES DAS ABAS
  // ==========================================

  const Dashboard = () => {
    const [detailType, setDetailType] = useState<string | null>(null);
    const [pieDetail, setPieDetail] = useState<any>(null);
    const [pieDetailPinned, setPieDetailPinned] = useState(false);
    const availableMonths = Array.from(new Set((transactions || []).map(tx => {
        const d = parseLocalDate(tx?.date);
        if (isNaN(d.getTime())) return '';
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }))).filter(m => m !== '').sort().reverse() as string[];

    const [viewMode, setViewMode] = useState('month'); 
    const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
    const [calendarYear, setCalendarYear] = useState(() => Number(currentMonthStr.slice(0, 4)) || new Date().getFullYear());
    const [isCalendarOpen, setIsCalendarOpen] = useState(false);
    const selectedMonthLabel = new Date(`${selectedMonth}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const monthNames = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

    const filteredTxs = viewMode === 'all' 
        ? transactions 
        : (transactions || []).filter(tx => String(tx?.date || '').startsWith(selectedMonth));

    const incomes = filteredTxs.filter(tx => String(tx?.type) === 'income');
    const expenses = filteredTxs.filter(tx => String(tx?.type) !== 'income' && !tx?.isCardPaymentEntry);

    // Cálculos de Planejado e Executado
    const plannedIncomes = incomes.reduce((acc, curr) => acc + (parseFloat(curr?.totalAmount) || 0), 0);
    const paidIncomes = incomes.reduce((acc, tx: any) => {
      const saleSplits = (tx.splits || []).filter((split: any) => split?.isSaleReceivable);
      if (tx.isSaleReceivable || saleSplits.length > 0) {
        return acc + saleSplits.filter((split: any) => split.paid).reduce((sum: number, split: any) => sum + (parseFloat(split.amount) || 0), 0);
      }
      return acc + (tx.status === 'paid' ? (parseFloat(tx.totalAmount) || 0) : 0);
    }, 0);
    const incomeProgress = plannedIncomes > 0 ? (paidIncomes / plannedIncomes) * 100 : 0;

    const plannedExpenses = expenses.reduce((acc, curr) => acc + (parseFloat(curr?.myAmount) || 0), 0);
    const paidExpenses = expenses.filter(tx => tx?.status === 'paid').reduce((acc, curr) => acc + (parseFloat(curr?.myAmount) || 0), 0);
    const expenseProgress = plannedExpenses > 0 ? (paidExpenses / plannedExpenses) * 100 : 0;

    const saldoAtual = paidIncomes - paidExpenses;
    const saldoProjetado = plannedIncomes - plannedExpenses;

    const receivableItems: any[] = [
      ...expenses.flatMap((tx: any) => (tx.splits || []).flatMap((split: any, splitIndex: number) =>
        split?.paid ? [] : [{
          id: `expense-${tx.id}-${splitIndex}`,
          desc: tx.desc || 'Despesa compartilhada',
          person: split?.name || 'Pessoa não informada',
          amount: parseFloat(split?.amount) || 0,
          date: tx.date || '',
          source: 'Despesa compartilhada'
        }]
      )),
      ...incomes.flatMap((tx: any) => {
        if (!isSalesCategory(tx) || (!tx.isSaleReceivable && tx.status === 'paid')) return [];
        const saleSplits = (tx.splits || []).filter((split: any) => split?.isSaleReceivable);
        if (saleSplits.length) {
          return saleSplits.flatMap((split: any, splitIndex: number) => split?.paid ? [] : [{
            id: `sale-${tx.id}-${splitIndex}`,
            desc: tx.desc || 'Venda',
            person: split?.name || 'Comprador não informado',
            amount: parseFloat(split?.amount) || 0,
            date: tx.date || '',
            source: 'Venda'
          }]);
        }
        return tx.status !== 'paid' ? [{
          id: `sale-${tx.id}`,
          desc: tx.desc || 'Venda',
          person: tx.buyerName || 'Comprador não informado',
          amount: parseFloat(tx.totalAmount) || 0,
          date: tx.date || '',
          source: 'Venda'
        }] : [];
      })
    ];
    const totalReceivables = receivableItems.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
    const analyticsTransactions = (transactions || []).filter(tx => String(tx?.date || '').startsWith(selectedMonth));
    const analyticsExpenses = analyticsTransactions.filter(tx => tx?.type !== 'income' && !tx?.isCardPaymentEntry);
    const analyticsIncomes = analyticsTransactions.filter(tx => tx?.type === 'income');
    const createBreakdown = (entries: any[], getLabel: (entry: any) => string, getAmount: (entry: any) => number) => {
      const totals = entries.reduce((result: Record<string, number>, entry: any) => {
        const label = String(getLabel(entry) || '').trim() || 'Sem categoria';
        const amount = getAmount(entry);
        if (amount > 0) result[label] = (result[label] || 0) + amount;
        return result;
      }, {});
      return (Object.entries(totals) as [string, number][]).map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount);
    };
    const createCategoryBreakdown = (entries: any[], getAmount: (entry: any) => number) => {
      const groups: Record<string, { label: string; amount: number; children: Record<string, number> }> = {};
      entries.forEach((tx: any) => {
        const parentLabel = String(tx.parentCategory || tx.category || '').trim() || 'Sem categoria';
        const parentId = tx.parentCategoryId || tx.categoryId || categories.find((item: any) => !item.parentCategoryId && item.name === parentLabel)?.id || '';
        const hasChildren = Boolean(parentId && categories.some((item: any) => item.parentCategoryId === parentId));
        const childLabel = tx.parentCategoryId && tx.categoryId !== tx.parentCategoryId
          ? String(tx.category || tx.subcategory || '').trim()
          : (hasChildren ? 'Sem subcategoria' : '');
        const amount = getAmount(tx);
        if (amount <= 0) return;
        if (!groups[parentLabel]) groups[parentLabel] = { label: parentLabel, amount: 0, children: {} };
        groups[parentLabel].amount += amount;
        if (childLabel) groups[parentLabel].children[childLabel] = (groups[parentLabel].children[childLabel] || 0) + amount;
      });
      return Object.values(groups).map(group => ({
        label: group.label,
        amount: group.amount,
        children: Object.entries(group.children).map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount)
      })).sort((a, b) => b.amount - a.amount);
    };
    const expenseCategoryItems = createCategoryBreakdown(analyticsExpenses, tx => parseFloat(tx.myAmount) || 0);
    const incomeCategoryItems = createCategoryBreakdown(analyticsIncomes, tx => parseFloat(tx.totalAmount) || 0);
    const expenseAccountItems = createBreakdown(analyticsExpenses, tx => {
      const account = cards.find((card: any) => card.id === tx.methodId);
      return account?.name || tx.method || 'Pix / Débito / Dinheiro';
    }, tx => parseFloat(tx.myAmount) || 0);
    const getAccountName = (accountId: string) => cards.find((card: any) => card.id === accountId)?.name || 'Conta não informada';
    const incomeAccountTotals: Record<string, number> = {};
    const addIncomeForAccount = (label: string, amount: number) => {
      if (amount > 0) incomeAccountTotals[label] = (incomeAccountTotals[label] || 0) + amount;
    };
    analyticsIncomes.forEach((tx: any) => {
      const saleSplits = (tx.splits || []).filter((split: any) => split?.isSaleReceivable);
      if (tx.isSaleReceivable || saleSplits.length > 0) {
        if (saleSplits.length > 0) {
          saleSplits.forEach((split: any) => addIncomeForAccount(
            split.paid ? getAccountName(String(split.receivedAccountId || '')) : 'A receber',
            parseFloat(split.amount) || 0
          ));
        } else {
          addIncomeForAccount('A receber', parseFloat(tx.totalAmount) || 0);
        }
      } else {
        const label = tx.status === 'paid' ? getAccountName(String(tx.settlementAccountId || '')) : 'A receber';
        addIncomeForAccount(label, parseFloat(tx.totalAmount) || 0);
      }
    });
    const incomeAccountItems = Object.entries(incomeAccountTotals).map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount);

    const [analyticsYear, analyticsMonthNumber] = selectedMonth.split('-').map(Number);
    const monthlyBalanceItems = Array.from({ length: 3 }, (_, index) => {
      const date = new Date(analyticsYear, analyticsMonthNumber + index - 3, 1, 12);
      const key = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
      const monthTransactions = (transactions || []).filter(tx => String(tx?.date || '').startsWith(key));
      const income = monthTransactions.filter(tx => tx?.type === 'income')
        .reduce((sum: number, tx: any) => sum + (parseFloat(tx?.totalAmount) || 0), 0);
      const expenses = monthTransactions.filter(tx => tx?.type !== 'income' && !tx?.isCardPaymentEntry)
        .reduce((sum: number, tx: any) => sum + (parseFloat(tx?.myAmount) || 0), 0);
      return { key, year: date.getFullYear(), month: monthNames[date.getMonth()], income, expenses };
    });
    const firstBalanceMonth = monthlyBalanceItems[0];
    const lastBalanceMonth = monthlyBalanceItems[2];
    const balanceRangeLabel = firstBalanceMonth.year === lastBalanceMonth.year
      ? firstBalanceMonth.month + ' - ' + lastBalanceMonth.month + ' ' + lastBalanceMonth.year
      : firstBalanceMonth.month + ' ' + firstBalanceMonth.year + ' - ' + lastBalanceMonth.month + ' ' + lastBalanceMonth.year;
    const maxBalanceAmount = Math.max(0, ...monthlyBalanceItems.flatMap(month => [month.income, month.expenses]));
    const shiftAnalyticsMonth = (offset: number) => {
      const date = new Date(analyticsYear, analyticsMonthNumber - 1 + offset, 1, 12);
      setSelectedMonth(date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0'));
    };
    const analyticsMonthLabel = new Date(selectedMonth + '-01T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const togglePieDetail = (title: string, label: string) => {
      if (pieDetailPinned && pieDetail?.title === title && pieDetail?.label === label) {
        setPieDetail(null); setPieDetailPinned(false);
      } else {
        setPieDetail({ title, label }); setPieDetailPinned(true);
      }
    };
    const renderPieChart = (title: string, items: Array<{ label: string; amount: number; children?: Array<{ label: string; amount: number }> }>) => {
      const total = items.reduce((sum, item) => sum + item.amount, 0);
      const colors = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#64748b'];
      const circumference = 2 * Math.PI * 52;
      let offset = 0;
      const segments = items.map((item, index) => {
        const length = total > 0 ? item.amount / total * circumference : 0;
        const segment = { ...item, color: colors[index % colors.length], length, offset };
        offset += length;
        return segment;
      });
      const detailItem = pieDetail?.title === title ? items.find(item => item.label === pieDetail.label && item.children?.length) : null;
      return (
        <section key={title} onMouseLeave={() => { if (!pieDetailPinned) setPieDetail(null); }} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h3 className="font-bold text-gray-800 dark:text-gray-100">{title}</h3>
          {items.some(item => item.children?.length) && <p className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">Passe o mouse ou clique em uma categoria para detalhar.</p>}
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">Sem lançamentos neste mês.</p>
          ) : (
            <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <svg viewBox="0 0 144 144" role="img" aria-label={title + ', total de R$ ' + formatBRL(total)} className="h-40 w-40 shrink-0">
                <circle cx="72" cy="72" r="52" fill="none" stroke="#e5e7eb" strokeWidth="24" />
                {segments.map(segment => (
                  <circle key={segment.label} cx="72" cy="72" r="52" fill="none" stroke={segment.color} strokeWidth="24"
                    strokeDasharray={segment.length + ' ' + (circumference - segment.length)}
                    strokeDashoffset={-segment.offset} transform="rotate(-90 72 72)" className={segment.children?.length ? 'cursor-pointer' : ''}
                    onMouseEnter={() => { if (!pieDetailPinned && segment.children?.length) setPieDetail({ title, label: segment.label }); }}
                    onClick={() => { if (segment.children?.length) togglePieDetail(title, segment.label); }}>
                    <title>{segment.label}: R$ {formatBRL(segment.amount)}{segment.children?.length ? ' • clique para detalhar' : ''}</title>
                  </circle>
                ))}
                <text x="72" y="68" textAnchor="middle" className="fill-gray-500 dark:fill-gray-400" fontSize="10">Total</text>
                <text x="72" y="84" textAnchor="middle" className="fill-gray-800 dark:fill-gray-100" fontSize="10" fontWeight="700">R$ {formatBRL(total)}</text>
              </svg>
              <div className="w-full">
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {segments.map(segment => (
                    <div key={segment.label} className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: segment.color }} />
                        {segment.children?.length ? <button type="button" onMouseEnter={() => { if (!pieDetailPinned) setPieDetail({ title, label: segment.label }); }} onClick={() => togglePieDetail(title, segment.label)} className="truncate text-left text-blue-700 underline decoration-dotted underline-offset-2 dark:text-blue-300">{segment.label}</button> : <span className="truncate text-gray-700 dark:text-gray-300">{segment.label}</span>}
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="font-semibold text-gray-800 dark:text-gray-100">R$ {formatBRL(segment.amount)}</span>
                        <span className="ml-2 text-gray-500 dark:text-gray-400">{(segment.amount / total * 100).toFixed(1)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
                {detailItem && <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-900/20">
                  <div className="mb-2 flex items-center justify-between gap-2"><p className="text-xs font-bold text-gray-800 dark:text-gray-100">{detailItem.label} • detalhamento</p><button type="button" onClick={() => { setPieDetail(null); setPieDetailPinned(false); }} aria-label="Fechar detalhamento" className="text-gray-500 hover:text-gray-800 dark:text-gray-300">×</button></div>
                  <div className="space-y-1.5">{detailItem.children?.map(child => <div key={child.label} className="flex items-center justify-between gap-3 text-xs"><span className="truncate text-gray-700 dark:text-gray-300">{child.label}</span><span className="shrink-0 font-semibold text-gray-800 dark:text-gray-100">R$ {formatBRL(child.amount)} <span className="font-normal text-gray-500">{(child.amount / detailItem.amount * 100).toFixed(1)}%</span></span></div>)}</div>
                </div>}
              </div>
            </div>
          )}
        </section>
      );
    };

    const detailRows = detailType === 'receivables'
      ? receivableItems.map(item => ({ ...item, category: item.source, isReceivable: true, status: 'pending' }))
      : (detailType === 'income' ? incomes : expenses).map((tx: any) => ({
          id: tx.id,
          desc: tx.desc || 'Lançamento',
          person: detailType === 'income' ? (tx.buyerName || '') : '',
          category: tx.parentCategory && tx.category !== tx.parentCategory ? String(tx.parentCategory) + ' › ' + String(tx.category) : (tx.category || 'Sem categoria'),
          amount: parseFloat(detailType === 'income' ? tx.totalAmount : tx.myAmount) || 0,
          date: tx.date || '',
          observation: tx.observation || '',
          status: tx.status || 'pending',
          isReceivable: false
        }));

    return (
      <div className="space-y-6 animate-fadeIn pb-10">
        <div className="flex justify-between items-end">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Visão Geral</h2>
          <div className="flex bg-gray-200 dark:bg-gray-700 p-1 rounded-lg">
            <button onClick={() => setViewMode('month')} className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${viewMode === 'month' ? 'bg-white dark:bg-gray-600 text-gray-800 dark:text-gray-100 shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}>Por Mês</button>
            <button onClick={() => setViewMode('all')} className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${viewMode === 'all' ? 'bg-white dark:bg-gray-600 text-gray-800 dark:text-gray-100 shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}>Geral</button>
          </div>
        </div>

        {viewMode === 'month' && (
          <div className="mb-2 max-w-xl">
            <button type="button" onClick={() => setIsCalendarOpen(open => !open)} aria-expanded={isCalendarOpen} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold capitalize text-gray-700 shadow-sm hover:border-blue-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Mês de Referência:</span>
              <span>{selectedMonthLabel}</span>
              <Icons.ChevronDown size={16} className={isCalendarOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>
            {isCalendarOpen && (
              <div className="mt-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Escolher mês</span>
                  <div className="flex items-center gap-3">
                    <button type="button" aria-label="Ano anterior" onClick={() => setCalendarYear(year => year - 1)} className="rounded-lg px-2 py-1 font-bold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">‹</button>
                    <span className="min-w-12 text-center font-bold text-gray-800 dark:text-gray-100">{calendarYear}</span>
                    <button type="button" aria-label="Próximo ano" onClick={() => setCalendarYear(year => year + 1)} className="rounded-lg px-2 py-1 font-bold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">›</button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {monthNames.map((name, index) => {
                    const monthValue = `${calendarYear}-${String(index + 1).padStart(2, '0')}`;
                    const active = selectedMonth === monthValue;
                    return <button key={monthValue} type="button" onClick={() => { setSelectedMonth(monthValue); setIsCalendarOpen(false); }} className={`rounded-lg px-2 py-2 text-xs font-bold transition-colors ${active ? 'bg-blue-600 text-white shadow' : 'bg-gray-50 text-gray-600 hover:bg-blue-50 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'}`}>{name}</button>;
                  })}
                </div>
              </div>
            )}
          </div>
        )}
        {/* Painéis de Saldo Real x Projetado */}
        <div className="grid grid-cols-2 gap-4">
           <div className="bg-blue-600 p-5 rounded-xl text-white shadow-md relative overflow-hidden">
              <span className="text-xs text-blue-200 font-medium">Saldo Atual (Efetivado)</span>
              <p className="text-2xl font-bold mt-1">R$ {formatBRL(saldoAtual)}</p>
              <Icons.Wallet size={20} className="hidden" />
              <div className="absolute -right-3 -bottom-3 text-blue-500 opacity-30 transform scale-[4]">
                <Icons.Wallet size={20} />
              </div>
           </div>
           <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 rounded-xl shadow-sm relative overflow-hidden">
              <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Projeção do Mês</span>
              <p className={`text-2xl font-bold mt-1 ${saldoProjetado >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>R$ {formatBRL(saldoProjetado)}</p>
              <Icons.TrendingUp size={20} className="hidden" />
              <div className="absolute -right-3 -bottom-3 text-gray-100 dark:text-gray-700 transform scale-[4]">
                <Icons.TrendingUp size={20} />
              </div>
           </div>
        </div>

        {/* Barras de Progresso */}
        <div role="button" tabIndex={0} onClick={() => setDetailType('income')} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setDetailType('income'); }} className="cursor-pointer bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 rounded-xl shadow-sm hover:border-emerald-400 transition-colors">
          <div className="flex justify-between items-end mb-2">
             <div>
                <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">Receitas</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Recebido <strong className="text-emerald-600 dark:text-emerald-400">R$ {formatBRL(paidIncomes)}</strong> de R$ {formatBRL(plannedIncomes)}</p>
             </div>
             <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{isNaN(incomeProgress) ? 0 : incomeProgress.toFixed(0)}%</span>
          </div>
          <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2">
             <div className="bg-emerald-500 h-2 rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, incomeProgress || 0))}%` }}></div>
          </div>
        </div>

        <div role="button" tabIndex={0} onClick={() => setDetailType('expense')} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setDetailType('expense'); }} className="cursor-pointer bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 rounded-xl shadow-sm hover:border-red-400 transition-colors">
          <div className="flex justify-between items-end mb-2">
             <div>
                <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">Despesas</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Pago <strong className="text-red-600 dark:text-red-400">R$ {formatBRL(paidExpenses)}</strong> de R$ {formatBRL(plannedExpenses)}</p>
             </div>
             <span className="text-sm font-bold text-red-600 dark:text-red-400">{isNaN(expenseProgress) ? 0 : expenseProgress.toFixed(0)}%</span>
          </div>
          <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2">
             <div className="bg-red-500 h-2 rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, expenseProgress || 0))}%` }}></div>
          </div>
        </div>

        {/* Divisões a Receber */}
        <div role="button" tabIndex={0} onClick={() => setDetailType('receivables')} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setDetailType('receivables'); }} className="cursor-pointer bg-blue-50 dark:bg-blue-900/20 p-5 rounded-xl border border-blue-100 dark:border-blue-800/50 shadow-sm flex justify-between items-center hover:border-blue-400 transition-colors">
           <div>
              <h3 className="text-blue-800 dark:text-blue-300 text-sm font-bold mb-1">A Receber de Terceiros e Vendas</h3>
              <p className="text-xs text-blue-600 dark:text-blue-400">Aguardando pagamento / Pix</p>
           </div>
           <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">R$ {formatBRL(totalReceivables)}</p>
        </div>

        <div className="mt-5 flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
          <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">Análises do mês</h3>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => shiftAnalyticsMonth(-1)} aria-label="Mês anterior" className="rounded-lg bg-gray-100 px-2.5 py-1 text-lg text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600">‹</button>
            <span className="min-w-36 text-center text-xs font-bold uppercase text-gray-700 dark:text-gray-200">{analyticsMonthLabel}</span>
            <button type="button" onClick={() => shiftAnalyticsMonth(1)} disabled={selectedMonth >= currentMonthStr} aria-label="Próximo mês" className="rounded-lg bg-gray-100 px-2.5 py-1 text-lg text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600">›</button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {renderPieChart('Despesas por categoria', expenseCategoryItems)}
          {renderPieChart('Receitas por categoria', incomeCategoryItems)}
          {renderPieChart('Despesas por conta', expenseAccountItems)}
          {renderPieChart('Receitas por conta', incomeAccountItems)}
        </div>

        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-gray-800 dark:text-gray-100">Balanço mensal</h3>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Receitas e despesas dos três meses encerrados no mês selecionado</p>
            </div>
            <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:bg-gray-700 dark:text-gray-200">{balanceRangeLabel}</span>
          </div>
          <div className="mb-4 flex flex-wrap gap-4 text-xs">
            <span className="flex items-center gap-2 text-gray-600 dark:text-gray-300"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />Receitas</span>
            <span className="flex items-center gap-2 text-gray-600 dark:text-gray-300"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />Despesas</span>
            <div className="ml-auto flex items-center gap-2">
              <button type="button" onClick={() => shiftAnalyticsMonth(-1)} aria-label="Janela de três meses anterior" className="rounded-lg bg-gray-100 px-2 py-0.5 text-lg text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600">‹</button>
              <button type="button" onClick={() => shiftAnalyticsMonth(1)} disabled={selectedMonth >= currentMonthStr} aria-label="Janela de três meses seguinte" className="rounded-lg bg-gray-100 px-2 py-0.5 text-lg text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600">›</button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 border-b border-gray-100 pb-4 dark:border-gray-700">
            {monthlyBalanceItems.map(month => (
              <div key={month.key} className="min-w-0 text-center">
                <div className="flex h-36 items-end justify-center gap-2 border-b border-gray-200 px-1 dark:border-gray-600">
                  <div title={'Receitas: R$ ' + formatBRL(month.income)} className="w-7 rounded-t bg-emerald-500 transition-all" style={{ height: month.income > 0 && maxBalanceAmount > 0 ? Math.max(3, month.income / maxBalanceAmount * 100) + '%' : '0%' }} />
                  <div title={'Despesas: R$ ' + formatBRL(month.expenses)} className="w-7 rounded-t bg-rose-500 transition-all" style={{ height: month.expenses > 0 && maxBalanceAmount > 0 ? Math.max(3, month.expenses / maxBalanceAmount * 100) + '%' : '0%' }} />
                </div>
                <p className="mt-2 text-xs font-bold text-gray-700 dark:text-gray-200">{month.month}</p>
                <div className="mt-1 space-y-0.5 text-[9px] leading-tight text-gray-500 dark:text-gray-400">
                  <p className="truncate">+ R$ {formatBRL(month.income)}</p>
                  <p className="truncate">− R$ {formatBRL(month.expenses)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      {detailType && createPortal(
        <div className="fixed inset-0 z-[9999] overflow-hidden bg-black/60 p-2 sm:p-4 dark:bg-black/80">
          <div className="flex h-full items-start justify-center overflow-y-auto overscroll-contain sm:items-center" style={{ WebkitOverflowScrolling: 'touch' }}>
            <div role="dialog" aria-modal="true" className="my-auto max-h-full w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">{detailType === 'income' ? 'Receitas do período' : detailType === 'expense' ? 'Despesas do período' : 'Valores a receber'}</h3>
                <button type="button" onClick={() => setDetailType(null)} className="px-2 py-1 font-bold text-gray-400">✕</button>
              </div>
              <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">{viewMode === 'all' ? 'Todos os períodos' : `Período: ${selectedMonth}`}</p>
              <div className="space-y-2">
                {detailRows.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">{detailType === 'receivables' ? 'Nenhum valor pendente neste período.' : 'Nenhum lançamento neste período.'}</p>
                ) : detailRows.map((item: any) => (
                  <div key={item.id} className="rounded-xl border border-gray-100 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-900/50">
                    <div className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{item.desc}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{item.category} • {item.date ? formatLocalDate(item.date) : 'Sem data'}</p>
                        {item.person && <p className="mt-1 text-xs font-medium text-blue-700 dark:text-blue-300">{item.isReceivable ? 'Devedor: ' : 'Comprador: '}{item.person}</p>}
                      </div>
                      <p className="shrink-0 text-sm font-bold text-gray-800 dark:text-gray-100">R$ {formatBRL(item.amount)}</p>
                    </div>
                    {item.observation && <p className="mt-2 whitespace-pre-wrap text-xs text-gray-600 dark:text-gray-300">{item.observation}</p>}
                    <p className={`mt-1 text-[10px] font-medium ${item.status === 'paid' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>{item.status === 'paid' ? (detailType === 'income' ? 'Recebido' : 'Pago') : 'Pendente'}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
      </div>
    );
  };

  const CardsManagement = () => {
    const [isAdding, setIsAdding] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [cardForm, setCardForm] = useState({ name: '', brand: 'Conta/Pix', closingDay: '', dueDay: '', limit: 0, cashbackPct: 0, obs: '', pixKey: '', isDefaultPix: false, isDefaultAccount: false, isDefaultPayment: false, openingBalance: 0 });
    const [displayLimit, setDisplayLimit] = useState('');
    const [displayOpeningBalance, setDisplayOpeningBalance] = useState('');
    const [selectedPixCard, setSelectedPixCard] = useState<any>(null);
    const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
    const [selectedCardMonth, setSelectedCardMonth] = useState(currentMonthStr);
    const [showArchivedCards, setShowArchivedCards] = useState(false);
    const [archiveTarget, setArchiveTarget] = useState<any>(null);
    const [archiveDate, setArchiveDate] = useState(getLocalDateInputValue());
    const [archiveReason, setArchiveReason] = useState('');
    const [archiveError, setArchiveError] = useState('');

    const handleSaveCard = async (e: any) => {
      e.preventDefault();
      if (!user) return;
      try {
        const cardData = {
          name: cardForm.name, brand: cardForm.brand, closingDay: cardForm.closingDay || '', dueDay: cardForm.dueDay || '',
          limit: cardForm.brand === 'Conta/Pix' ? 0 : (parseCurrencyToNumber(displayLimit, currencyMaskEnabled) || 0), cashbackPct: parseFloat(cardForm.cashbackPct as any) || 0,
          obs: cardForm.obs || '', pixKey: cardForm.pixKey || '', isDefaultPix: cardForm.isDefaultPix,
          isDefaultAccount: cardForm.brand === 'Conta/Pix' && cardForm.isDefaultAccount,
          isDefaultPayment: Boolean(cardForm.isDefaultPayment),
          openingBalance: cardForm.brand === 'Conta/Pix' ? parseCurrencyToNumber(displayOpeningBalance, currencyMaskEnabled) : 0
        };

        if (cardData.isDefaultAccount) {
           const others = cards.filter(c => c.isDefaultAccount && c.id !== editingId);
           for (const account of others) await updateDoc(doc(db, 'users', user.uid, 'cards', account.id), { isDefaultAccount: false });
        }

        if (cardData.isDefaultPayment) {
           const others = cards.filter(c => c.isDefaultPayment && c.id !== editingId);
           await Promise.all(others.map(card => updateDoc(doc(db, 'users', user.uid, 'cards', card.id), { isDefaultPayment: false })));
        }

        if (cardData.isDefaultPix) {
           const others = cards.filter(c => c.isDefaultPix && c.id !== editingId);
           for (const o of others) {
              await updateDoc(doc(db, 'users', user.uid, 'cards', o.id), { isDefaultPix: false });
           }
        }

        if (editingId) {
           await updateDoc(doc(db, 'users', user.uid, 'cards', editingId), cardData);
        } else {
           await addDoc(collection(db, 'users', user.uid, 'cards'), cardData);
        }

        setIsAdding(false); setEditingId(null); setDisplayLimit(''); setDisplayOpeningBalance('');
        setCardForm({ name: '', brand: 'Conta/Pix', closingDay: '', dueDay: '', limit: 0, cashbackPct: 0, obs: '', pixKey: '', isDefaultPix: false, isDefaultAccount: false, isDefaultPayment: false, openingBalance: 0 });
      } catch (err) { console.error(err); }
    };

    const handleDeleteCard = async (id: string) => {
      if (!user) return;
      const linkedTransactions = transactions.filter((tx: any) =>
        String(tx.methodId || '') === id ||
        String(tx.settlementAccountId || '') === id ||
        (Array.isArray(tx.splits) && tx.splits.some((split: any) => String(split?.receivedAccountId || '') === id))
      );
      if (linkedTransactions.length > 0) {
        alert(`Este cartão/conta possui ${linkedTransactions.length} lançamento(s) vinculado(s). Exclua primeiro todos os lançamentos relacionados.`);
        return;
      }
      if (window.confirm("Deseja realmente excluir este cartão/conta?")) {
        try { await deleteDoc(doc(db, 'users', user.uid, 'cards', id)); }
        catch (err) { console.error(err); }
      }
    };

    const openArchiveCard = (card: any) => {
      setArchiveTarget(card);
      setArchiveDate(getLocalDateInputValue());
      setArchiveReason('');
      setArchiveError('');
    };

    const handleConfirmArchiveCard = async (event: any) => {
      event.preventDefault();
      if (!user || !archiveTarget) return;
      const reason = String(archiveReason || '').trim();
      if (!archiveDate || !reason) {
        setArchiveError('Informe a data e o motivo do arquivamento.');
        return;
      }
      try {
        await updateDoc(doc(db, 'users', user.uid, 'cards', archiveTarget.id), {
          archived: true,
          archivedAt: archiveDate,
          archiveReason: reason,
          isDefaultAccount: false,
          isDefaultPix: false,
          isDefaultPayment: false
        });
        if (selectedCardId === archiveTarget.id) setSelectedCardId(null);
        setArchiveTarget(null);
      } catch (err) {
        console.error('Erro ao arquivar conta/cartão', err);
        setArchiveError('Não foi possível arquivar. Tente novamente.');
      }
    };

    const handleUnarchiveCard = async (id: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'cards', id), {
          archived: false,
          archivedAt: '',
          archiveReason: ''
        });
      } catch (err) { console.error('Erro ao reativar conta/cartão', err); }
    };

    const openEditCard = (c: any) => {
       setEditingId(c.id);
       setCardForm({
          name: c.name || '', brand: c.brand || 'Conta/Pix', closingDay: c.closingDay || '', dueDay: c.dueDay || '',
          limit: c.limit || 0, cashbackPct: c.cashbackPct || 0, obs: c.obs || '', pixKey: c.pixKey || '', isDefaultPix: c.isDefaultPix || false, isDefaultAccount: c.isDefaultAccount || false, isDefaultPayment: c.isDefaultPayment || false, openingBalance: c.openingBalance || 0
       });
       setDisplayLimit(formatCurrencyValueForEntry(c.limit || 0, currencyMaskEnabled));
       setDisplayOpeningBalance(formatCurrencyValueForEntry(c.openingBalance || 0, currencyMaskEnabled));
       setIsAdding(true);
       window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const cancelEdit = () => {
       setIsAdding(false); setEditingId(null); setDisplayLimit(''); setDisplayOpeningBalance('');
       setCardForm({ name: '', brand: 'Conta/Pix', closingDay: '', dueDay: '', limit: 0, cashbackPct: 0, obs: '', pixKey: '', isDefaultPix: false, isDefaultAccount: false, isDefaultPayment: false, openingBalance: 0 });
    };

    const sortedCards = cards
      .filter((card: any) => showArchivedCards || !card.archived)
      .sort((a: any, b: any) =>
        String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR', { sensitivity: 'base' })
      );
    const selectedCard = sortedCards.find((card: any) => card.id === selectedCardId) || null;
    const selectedCardIsCredit = selectedCard ? (parseFloat(selectedCard.limit) || 0) > 0 : false;
    const selectedCardMovements: any[] = selectedCard
      ? selectedCardIsCredit
        ? transactions
            .filter((tx: any) => tx.methodId === selectedCard.id && String(tx.date || '').startsWith(selectedCardMonth))
            .map((tx: any) => ({
              id: `transaction-${tx.id}`,
              description: tx.desc || 'Lançamento',
              date: tx.date,
              amount: parseFloat(tx.totalAmount) || 0,
              type: tx.type === 'income' ? 'income' : 'expense',
              status: tx.status === 'paid' ? (tx.type === 'income' ? 'Recebido' : 'Pago') : 'Pendente',
              detail: tx.category || tx.method || ''
            }))
        : [
            ...transactions
              .filter((tx: any) => tx.status === 'paid' && !tx.isSaleReceivable && !(tx.splits || []).some((split: any) => split?.isSaleReceivable) && tx.settlementAccountId === selectedCard.id && String(tx.paymentDate || tx.date || '').startsWith(selectedCardMonth))
              .map((tx: any) => ({
                id: `settlement-${tx.id}`,
                description: tx.desc || 'Lançamento',
                date: tx.paymentDate || tx.date,
                amount: parseFloat(tx.totalAmount) || 0,
                type: tx.type === 'income' ? 'income' : 'expense',
                status: 'Efetivado',
                detail: tx.method || ''
              })),
            ...transactions.flatMap((tx: any) => (tx.splits || [])
              .filter((split: any) => split?.paid && split?.receivedAccountId === selectedCard.id && String(split.receivedDate || '').startsWith(selectedCardMonth))
              .map((split: any, index: number) => ({
                id: `reimbursement-${tx.id}-${index}`,
                description: `${tx.desc || 'Lançamento'} • ${split.isSaleReceivable ? 'Venda recebida de' : 'Reembolso de'} ${split.name}`,
                date: split.receivedDate,
                amount: parseFloat(split.amount) || 0,
                type: 'income',
                status: 'Recebido',
                detail: split.isSaleReceivable ? 'Venda' : 'Reembolso'
              })))
          ]
      : [];
    selectedCardMovements.sort((a: any, b: any) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime());
    const selectedCardInvoiceTotal = selectedCardIsCredit
      ? selectedCardMovements.filter((movement: any) => movement.type === 'expense')
          .reduce((sum: number, movement: any) => sum + (parseFloat(movement.amount) || 0), 0)
      : 0;

    const changeSelectedCardMonth = (amount: number) => {
      const [year, month] = selectedCardMonth.split('-').map(Number);
      const nextMonth = new Date(year, month - 1 + amount, 1, 12);
      setSelectedCardMonth(`${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`);
    };

    return (
      <div className="animate-fadeIn pb-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Contas e Cartões</h2>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300">
              <input type="checkbox" checked={showArchivedCards} onChange={event => setShowArchivedCards(event.target.checked)} className="h-4 w-4 rounded text-blue-600" />
              Exibir arquivados
            </label>
            <button onClick={() => isAdding ? cancelEdit() : setIsAdding(true)} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${isAdding ? 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300' : 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'}`}>
              {isAdding ? 'Cancelar' : '+ Adicionar'}
            </button>
          </div>
        </div>

        {isAdding && (
          <form onSubmit={handleSaveCard} className="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm mb-6 space-y-4">
            <h3 className="font-bold text-gray-800 dark:text-gray-100 border-b dark:border-gray-700 pb-2">{editingId ? 'Editar Conta/Cartão' : 'Nova Conta ou Cartão'}</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Nome (Instituição)</label>
                <input required type="text" value={cardForm.name} onChange={e => setCardForm({...cardForm, name: e.target.value})} placeholder="Ex: Nubank, Itaú..." className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" />
              </div>
              {cardForm.brand !== 'Conta/Pix' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Limite do cartão</label>
                  <input type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} value={displayLimit} onChange={e => setDisplayLimit(formatCurrencyEntry(e.target.value, currencyMaskEnabled))} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Bandeira / Tipo</label>
                <select value={cardForm.brand} onChange={e => setCardForm({...cardForm, brand: e.target.value})} className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100">
                  <option value="Conta/Pix">Somente Conta</option>
                  <option value="Mastercard">Mastercard</option>
                  <option value="Visa">Visa</option>
                  <option value="Elo">Elo</option>
                  <option value="Amex">Amex</option>
                </select>
              </div>
              {cardForm.brand === 'Conta/Pix' && (
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Saldo inicial da conta</label>
                  <input type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} value={displayOpeningBalance} onChange={e => setDisplayOpeningBalance(formatCurrencyEntry(e.target.value, currencyMaskEnabled))} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" />
                  <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">Informe o saldo atual no início do controle.</p>
                  <label className="mt-3 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <input type="checkbox" checked={cardForm.isDefaultAccount} onChange={e => setCardForm({...cardForm, isDefaultAccount: e.target.checked})} className="h-4 w-4 rounded text-blue-600" />
                    Conta Padrão para efetivações
                  </label>
                </div>
              )}
              <label className="col-span-2 flex cursor-pointer items-center gap-2 rounded-lg bg-blue-50 p-3 text-sm text-gray-700 dark:bg-blue-900/20 dark:text-gray-200">
                <input type="checkbox" checked={cardForm.isDefaultPayment} onChange={e => setCardForm({ ...cardForm, isDefaultPayment: e.target.checked })} className="h-4 w-4 rounded text-blue-600" />
                Forma de pagamento padrão para novas despesas
              </label>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Dia Fechamento</label>
                <input type="number" min="1" max="31" value={cardForm.closingDay} onChange={e => setCardForm({...cardForm, closingDay: e.target.value})} placeholder="Opcional" className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Dia Vencimento</label>
                <input type="number" min="1" max="31" value={cardForm.dueDay} onChange={e => setCardForm({...cardForm, dueDay: e.target.value})} placeholder="Opcional" className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" />
              </div>
              <div className="col-span-2 border-t dark:border-gray-700 pt-4">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Chave Pix da Instituição</label>
                <input type="text" value={cardForm.pixKey} onChange={e => setCardForm({...cardForm, pixKey: e.target.value})} placeholder="CPF, Email..." className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" />
                <label className="flex items-center gap-2 mt-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                   <input type="checkbox" checked={cardForm.isDefaultPix} onChange={e => setCardForm({...cardForm, isDefaultPix: e.target.checked})} className="w-4 h-4 text-blue-600 rounded" />
                   Chave Pix Padrão para cobranças
                </label>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Cashback (%)</label>
                <input type="number" step="0.01" value={cardForm.cashbackPct} onChange={e => setCardForm({...cardForm, cashbackPct: e.target.value as any})} placeholder="Ex: 1.5" className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Observações</label>
                <textarea rows={2} value={cardForm.obs} onChange={e => setCardForm({...cardForm, obs: e.target.value})} placeholder="Detalhes..." className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 resize-none text-gray-800 dark:text-gray-100"></textarea>
              </div>
            </div>
            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl mt-4 transition-colors">Salvar</button>
          </form>
        )}

        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 cursor-grab active:cursor-grabbing select-none" style={{ msOverflowStyle: 'auto', scrollbarWidth: 'thin', touchAction: 'pan-x' }}>
          {sortedCards.map(c => {
            const usedLimit = transactions
              .filter((tx: any) => tx?.methodId === c.id && tx?.status !== 'paid')
              .reduce((sum: number, tx: any) => sum + (parseFloat(tx?.totalAmount) || 0), 0);
            const cardLimit = parseFloat(c.limit) || 0;
            const isCard = cardLimit > 0;
            const availableLimit = cardLimit - usedLimit;
            const settlementBalance = transactions
              .filter((tx: any) => tx.status === 'paid' && !tx.isSaleReceivable && !(tx.splits || []).some((split: any) => split?.isSaleReceivable) && tx.settlementAccountId === c.id)
              .reduce((sum: number, tx: any) => sum + (tx.type === 'income' ? 1 : -1) * (parseFloat(tx.totalAmount) || 0), 0);
            const receivedReimbursements = transactions.reduce((sum: number, tx: any) =>
              sum + (tx.splits || []).filter((split: any) => split?.paid && split?.receivedAccountId === c.id)
                .reduce((splitSum: number, split: any) => splitSum + (parseFloat(split.amount) || 0), 0), 0);
            const currentAccountBalance = (parseFloat(c.openingBalance) || 0) + settlementBalance + receivedReimbursements;
            const isSelected = selectedCardId === c.id;

            return (
              <div key={c.id} className={`w-[240px] min-w-[240px] flex-shrink-0 snap-start overflow-hidden rounded-2xl border shadow-sm transition-colors ${isSelected ? 'border-blue-500 bg-blue-50 dark:border-blue-500 dark:bg-blue-900/20' : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'}`}>
                <button type="button" onClick={() => setSelectedCardId(c.id)} aria-pressed={isSelected} className="block w-full p-4 text-left">
                  <div className="mb-4 flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${isCard ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}>
                        {isCard ? <Icons.CreditCard size={17} /> : <Icons.Wallet size={17} />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-gray-800 dark:text-gray-100">{c.name}</p>
                        <p className="truncate text-[11px] text-gray-500 dark:text-gray-400">{isCard ? (c.brand || 'Cartão de crédito') : 'Conta bancária'}</p>
                      </div>
                    </div>
                    {isSelected && <Icons.CheckCircle size={17} className="shrink-0 text-blue-600 dark:text-blue-400" />}
                  </div>
                  <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">{isCard ? 'Limite disponível' : 'Saldo atual'}</p>
                  <p className="mt-0.5 text-xl font-extrabold text-gray-900 dark:text-gray-100">R$ {formatBRL(isCard ? availableLimit : currentAccountBalance)}</p>
                  <div className="mt-3 flex min-h-5 flex-wrap gap-1.5">
                    {c.isDefaultAccount && c.brand === 'Conta/Pix' && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">Conta Padrão</span>}
                    {c.isDefaultPayment && !c.archived && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">Forma padrão</span>}
                    {c.isDefaultPix && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">Pix Padrão</span>}
                  </div>
                </button>
                <div className="flex items-center justify-between border-t border-gray-200 px-3 py-2 dark:border-gray-700">
                  <button type="button" onClick={() => { const payload = generatePixPayload(c.pixKey, 0, c.name); setSelectedPixCard({ ...c, payload }); }} disabled={!c.pixKey} title={c.pixKey ? 'Mostrar QR Code Pix' : 'Esta conta não tem chave Pix cadastrada'} className="rounded-lg p-2 text-blue-500 hover:bg-blue-100 disabled:opacity-30 dark:hover:bg-blue-900/30"><Icons.QrCode size={16} /></button>
                  <button type="button" onClick={() => openEditCard(c)} title="Editar conta/cartão" className="rounded-lg p-2 text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/30"><Icons.Edit size={16} /></button>
                  {c.archived && <span className="mr-auto text-[10px] font-semibold text-amber-600 dark:text-amber-400">Arquivado em {c.archivedAt ? formatLocalDate(c.archivedAt) : '—'}</span>}
                  <button type="button" onClick={() => c.archived ? handleUnarchiveCard(c.id) : openArchiveCard(c)} title={c.archived ? 'Reativar conta/cartão' : 'Arquivar conta/cartão'} className="rounded-lg px-2 py-1 text-xs font-medium text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/30">{c.archived ? 'Reativar' : 'Arquivar'}</button>
                  <button type="button" onClick={() => handleDeleteCard(c.id)} title="Excluir conta/cartão" className="rounded-lg p-2 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30"><Icons.Trash size={16} /></button>
                </div>
              </div>
            );
          })}
          {sortedCards.length === 0 && !isAdding && (
            <p className="text-gray-500 dark:text-gray-400 text-center py-10 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">{cards.length === 0 ? 'Nenhum registro cadastrado ainda.' : 'Nenhuma conta/cartão ativo. Marque “Exibir arquivados” para consultar os arquivados.'}</p>
          )}
        </div>
        {selectedCard && (
          <section className="mt-5 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-4 dark:border-gray-700">
              <div>
                <h3 className="font-bold text-gray-800 dark:text-gray-100">Lançamentos • {selectedCard.name}</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">{selectedCardIsCredit ? 'Compras realizadas neste cartão' : 'Entradas e saídas efetivadas nesta conta'}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => changeSelectedCardMonth(-1)} aria-label="Mês anterior" className="rounded-lg bg-gray-100 px-3 py-2 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600">‹</button>
                <input type="month" value={selectedCardMonth} onChange={e => setSelectedCardMonth(e.target.value)} className="rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                <button type="button" onClick={() => changeSelectedCardMonth(1)} aria-label="Próximo mês" className="rounded-lg bg-gray-100 px-3 py-2 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600">›</button>
                <button type="button" onClick={() => setSelectedCardId(null)} aria-label="Fechar lançamentos" className="ml-1 px-2 py-1 font-bold text-gray-400">✕</button>
              </div>
            </div>
            {(selectedCard.pixKey || selectedCard.obs || selectedCard.cashbackPct || selectedCardIsCredit) && (
              <div className="space-y-1 border-b border-gray-100 px-4 py-3 text-xs dark:border-gray-700">
                {selectedCardIsCredit && <p className="text-gray-500 dark:text-gray-400">{selectedCard.brand} • Fecha {selectedCard.closingDay || '—'} • Vence {selectedCard.dueDay || '—'}</p>}
                {(parseFloat(selectedCard.cashbackPct) || 0) > 0 && <p className="text-green-600 dark:text-green-400">Cashback: {selectedCard.cashbackPct}%</p>}
                {selectedCard.pixKey && <p className="break-all text-gray-600 dark:text-gray-300"><strong>Pix:</strong> {selectedCard.pixKey}</p>}
                {selectedCard.obs && <p className="whitespace-pre-wrap text-gray-500 dark:text-gray-400">{selectedCard.obs}</p>}
              </div>
            )}
            {selectedCardIsCredit && (
              <div className="flex items-center justify-between border-b border-gray-100 bg-blue-50 px-4 py-3 dark:border-gray-700 dark:bg-blue-900/20">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Total da fatura no mês selecionado</span>
                <strong className="text-lg text-gray-900 dark:text-gray-100">R$ {formatBRL(selectedCardInvoiceTotal)}</strong>
              </div>
            )}
            {selectedCardMovements.length === 0 ? (
              <p className="p-6 text-center text-sm text-gray-500 dark:text-gray-400">Nenhum lançamento neste mês.</p>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-700">
                {selectedCardMovements.map((movement: any) => (
                  <div key={movement.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-100">{movement.description}</p>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{formatLocalDate(movement.date)}{movement.detail ? ` • ${movement.detail}` : ''} • {movement.status}</p>
                    </div>
                    <span className={`shrink-0 text-sm font-bold ${movement.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {movement.type === 'income' ? '+' : '−'} R$ {formatBRL(movement.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      {archiveTarget && createPortal(
        <div className="fixed inset-0 z-[10000] overflow-hidden bg-black/60 p-2 sm:p-4 dark:bg-black/80">
          <div className="flex h-full items-start justify-center overflow-y-auto overscroll-contain sm:items-center" style={{ WebkitOverflowScrolling: 'touch' }}>
            <form onSubmit={handleConfirmArchiveCard} role="dialog" aria-modal="true" className="my-auto max-h-full w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-gray-700 dark:bg-gray-800">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-800 dark:text-gray-100">Arquivar {archiveTarget.name}</h3>
                <button type="button" onClick={() => setArchiveTarget(null)} className="px-2 py-1 font-bold text-gray-400">✕</button>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-300">O registro ficará oculto na lista. Você poderá consultá-lo novamente ao marcar “Exibir arquivados”.</p>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Data do arquivamento</label>
                <input type="date" required value={archiveDate} onChange={event => setArchiveDate(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Motivo</label>
                <textarea required rows={3} value={archiveReason} onChange={event => setArchiveReason(event.target.value)} placeholder="Ex.: conta encerrada ou cartão cancelado" className="w-full resize-y rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
              </div>
              {archiveError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{archiveError}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={() => setArchiveTarget(null)} className="flex-1 rounded-lg bg-gray-100 py-2 font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">Cancelar</button>
                <button type="submit" className="flex-1 rounded-lg bg-amber-600 py-2 font-medium text-white hover:bg-amber-700">Confirmar arquivamento</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
      {selectedPixCard && createPortal(
        <div className="fixed inset-0 z-[9999] overflow-hidden bg-black/60 p-2 sm:p-4 dark:bg-black/80">
          <div className="flex h-full items-start justify-center overflow-y-auto overscroll-contain sm:items-center" style={{ WebkitOverflowScrolling: 'touch' }}>
            <div role="dialog" aria-modal="true" className="my-auto max-h-full w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl border border-gray-100 bg-white p-6 text-center shadow-2xl dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-bold text-gray-800 dark:text-gray-100">Pix • {selectedPixCard.name}</h3>
                <button type="button" onClick={() => setSelectedPixCard(null)} className="px-2 py-1 font-bold text-gray-400">✕</button>
              </div>
              <div className="mb-4 flex justify-center rounded-xl bg-gray-50 p-3 dark:bg-gray-100">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(selectedPixCard.payload)}`} alt={`QR Code Pix de ${selectedPixCard.name}`} className="h-56 w-56" />
              </div>
              <p className="mb-4 break-all text-xs text-gray-500 dark:text-gray-400">Chave: <b className="text-gray-800 dark:text-gray-200">{selectedPixCard.pixKey}</b></p>
              <button type="button" onClick={async () => {
                await navigator.clipboard.writeText(selectedPixCard.payload);
                alert('Pix Copia e Cola copiado para a área de transferência!');
              }} className="w-full rounded-xl bg-blue-600 py-3 font-bold text-white shadow-md transition-colors hover:bg-blue-700">Copiar Pix Copia e Cola</button>
            </div>
          </div>
        </div>,
        document.body
      )}
      </div>
    );
  };

  const TransactionForm = () => {
    const [txType, setTxType] = useState('expense');
    const [desc, setDesc] = useState('');
    const [category, setCategory] = useState('');
    const [subcategory, setSubcategory] = useState('');
    const [incomeAccountId, setIncomeAccountId] = useState('');
    const [saleBuyers, setSaleBuyers] = useState<any[]>([{ name: '', amount: 0, displayAmount: '' }]);
    const [saleAutoSplit, setSaleAutoSplit] = useState(true);
    const [saleReceived, setSaleReceived] = useState(false);
    const [observation, setObservation] = useState('');
    const [includeInPersonSettlement, setIncludeInPersonSettlement] = useState(false);
    const [settlementPersonName, setSettlementPersonName] = useState('');
    const [amount, setAmount] = useState<number | ''>(''); 
    const [displayAmount, setDisplayAmount] = useState('');
    const [calcTarget, setCalcTarget] = useState<any>(null);

    const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
    const [firstInstallmentDate, setFirstInstallmentDate] = useState(new Date().toISOString().split('T')[0]);
    const [methodId, setMethodId] = useState(() => cards.find((card: any) => !card.archived && card.isDefaultPayment)?.id || 'pix');
    const [billCreditCardId, setBillCreditCardId] = useState('');
    const [installments, setInstallments] = useState(1);
    const [expenseType, setExpenseType] = useState('installment');
    
    const [isSplit, setIsSplit] = useState(false);
    const [autoSplit, setAutoSplit] = useState(true);
    const [includeMe, setIncludeMe] = useState(true);
    const [splits, setSplits] = useState<any[]>([{ name: '', amount: 0, displayAmount: '', paid: false }]);
    const [errorMsg, setErrorMsg] = useState('');
    const availableCards = cards.filter((card: any) => !card.archived);
    const bankAccounts = availableCards.filter((card: any) => card.brand === 'Conta/Pix');
    const defaultBankAccountId = bankAccounts.find((card: any) => card.isDefaultAccount)?.id || '';
    const [isSaving, setIsSaving] = useState(false);
    const categoryOptions = categories.filter((item: any) => item.type === txType && !item.archived && !item.parentCategoryId).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
    const selectedCategory = categoryOptions.find((item: any) => item.name === category);
    const subcategoryOptions = selectedCategory ? categories.filter((item: any) => item.parentCategoryId === selectedCategory.id && !item.archived).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'pt-BR')) : [];
    const selectedLeafCategory = subcategoryOptions.find((item: any) => item.name === subcategory) || selectedCategory;
    const categoryData = {
      category: selectedLeafCategory?.name || category,
      categoryId: selectedLeafCategory?.id || selectedCategory?.id || '',
      categorySystemKey: selectedCategory?.systemKey || '',
      parentCategoryId: selectedCategory?.id || '',
      parentCategory: selectedCategory?.name || category,
      subcategory: selectedLeafCategory?.id && selectedLeafCategory.id !== selectedCategory?.id ? selectedLeafCategory.name : ''
    };
    const isSaleCategory = txType === 'income' && isSalesCategory(selectedCategory || category);
    const isSaleReceivable = isSaleCategory && (!saleReceived || purchaseDate > getLocalDateInputValue());
    const isPayingBillWithCard = txType === 'expense' && methodId === 'bill-credit';
    const creditCards = availableCards.filter((card: any) => (parseFloat(card.limit) || 0) > 0);
    const selectedExpenseCardId = isPayingBillWithCard ? billCreditCardId : methodId;
    const selectedExpenseCard = cards.find((card: any) => card.id === selectedExpenseCardId) || null;
    const defaultCreditCardId = creditCards[0]?.id || '';
    const isValidDateInput = (value: any) => {
      const dateValue = String(value || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) return false;
      const parsedDate = new Date(dateValue + 'T12:00:00');
      return !isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === dateValue;
    };

    useEffect(() => {
      if (!incomeAccountId && defaultBankAccountId) setIncomeAccountId(defaultBankAccountId);
    }, [defaultBankAccountId, incomeAccountId]);

    useEffect(() => {
      if (isPayingBillWithCard && !billCreditCardId && defaultCreditCardId) setBillCreditCardId(defaultCreditCardId);
    }, [isPayingBillWithCard, billCreditCardId, defaultCreditCardId]);

    useEffect(() => {
      if (!isValidDateInput(purchaseDate)) {
        setFirstInstallmentDate('');
        return;
      }
      if (txType === 'income' || methodId === 'pix' || cards.length === 0) {
        setFirstInstallmentDate(purchaseDate);
        return;
      }
      const cardId = methodId === 'bill-credit' ? billCreditCardId : methodId;
      if (!cardId) { setFirstInstallmentDate(purchaseDate); return; }
      const card = cards.find(c => c.id === cardId);
      if (card && (card.limit || 0) > 0) {
        const pDate = new Date(purchaseDate + 'T12:00:00');
        const closingDay = Number(card.closingDay);
        const dueDay = Number(card.dueDay);
        if (!Number.isInteger(closingDay) || closingDay < 1 || closingDay > 31 || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
          setFirstInstallmentDate(purchaseDate);
          return;
        }
        let targetMonth = pDate.getMonth();
        const targetYear = pDate.getFullYear();
        const purchaseDay = pDate.getDate();
        if (purchaseDay >= closingDay) targetMonth += 1;
        if (dueDay < closingDay) targetMonth += 1;
        const firstDate = new Date(targetYear, targetMonth, dueDay);
        setFirstInstallmentDate(firstDate.toISOString().split('T')[0]);
      } else {
        setFirstInstallmentDate(purchaseDate);
      }
    }, [methodId, billCreditCardId, purchaseDate, cards, txType]);

    useEffect(() => {
      if (isSplit && autoSplit && amount) {
        const total = typeof amount === 'number' ? amount : parseFloat(amount as string) || 0;
        const numPeople = splits.length + (includeMe ? 1 : 0);
        if (numPeople > 0) {
            const equalShare = total / numPeople;
            setSplits(prev => prev.map(s => ({ 
              ...s, 
              amount: equalShare, 
              displayAmount: formatCurrencyValueForEntry(equalShare, currencyMaskEnabled) 
            })));
        }
      }
    }, [amount, splits.length, isSplit, autoSplit, includeMe]);

    useEffect(() => {
      if (!isSaleCategory || !saleAutoSplit || !saleBuyers.length) return;
      const totalCents = Math.round((Number(amount) || 0) * 100);
      const baseCents = Math.floor(totalCents / saleBuyers.length);
      const remainingCents = totalCents - baseCents * saleBuyers.length;
      setSaleBuyers(prev => prev.map((buyer, index) => {
        const share = (baseCents + (index < remainingCents ? 1 : 0)) / 100;
        return { ...buyer, amount: share, displayAmount: formatCurrencyValueForEntry(share, currencyMaskEnabled) };
      }));
    }, [amount, saleBuyers.length, isSaleCategory, saleAutoSplit, currencyMaskEnabled]);

    const handleAddSplit = () => setSplits([...splits, { name: '', amount: 0, displayAmount: '', paid: false }]);
    const handleRemoveSplit = (index: number) => setSplits(splits.filter((_, i) => i !== index));
    const handleAddSaleBuyer = () => setSaleBuyers(prev => [...prev, { name: '', amount: 0, displayAmount: '' }]);
    const handleRemoveSaleBuyer = (index: number) => setSaleBuyers(prev => prev.filter((_, i) => i !== index));
    const handleSaleBuyerChange = (index: number, field: string, value: any) => {
      if (field === 'displayAmount') {
        const formatted = formatCurrencyEntry(value, currencyMaskEnabled);
        setSaleAutoSplit(false);
        setSaleBuyers(prev => prev.map((buyer, i) => i === index
          ? { ...buyer, displayAmount: formatted, amount: parseCurrencyToNumber(formatted, currencyMaskEnabled) }
          : buyer));
        return;
      }
      setSaleBuyers(prev => prev.map((buyer, i) => i === index ? { ...buyer, [field]: value } : buyer));
    };
    
    const handleSplitChange = (index: number, field: string, value: any) => {
      const newSplits = [...splits];
      if (field === 'displayAmount') {
         const fmt = formatCurrencyEntry(value, currencyMaskEnabled);
         newSplits[index].displayAmount = fmt;
         newSplits[index].amount = parseCurrencyToNumber(fmt, currencyMaskEnabled);
         setAutoSplit(false);
      } else {
         newSplits[index][field] = value;
      }
      setSplits(newSplits);
    };

    const totalSplits = splits.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
    const parsedTotalAmount = typeof amount === 'number' ? amount : parseFloat(amount as string) || 0;
    const myShare = includeMe ? parsedTotalAmount - totalSplits : 0;
    const totalSaleBuyerShares = saleBuyers.reduce((sum, buyer) => sum + (parseFloat(buyer.amount) || 0), 0);

    const handleSubmit = async (e: any) => {
      e.preventDefault();
      if (!user) return;
      if (!desc || !amount) { setErrorMsg("Preencha descrição e valor total."); return; }
      if (!isValidDateInput(purchaseDate)) { setErrorMsg("Informe uma data de compra válida."); return; }
      if (txType === 'expense' && selectedExpenseCard && (parseFloat(selectedExpenseCard.limit) || 0) > 0 && !isValidDateInput(firstInstallmentDate)) {
        setErrorMsg("Informe uma data válida para o vencimento da primeira parcela.");
        return;
      }
      
      if (txType === 'income' && isSaleCategory) {
        if (!saleBuyers.length || saleBuyers.some(buyer => !String(buyer.name || '').trim())) {
          setErrorMsg('Informe o nome de todos os compradores.');
          return;
        }
        if (saleBuyers.some(buyer => (parseFloat(buyer.amount) || 0) <= 0) || Math.abs(totalSaleBuyerShares - parsedTotalAmount) > 0.05) {
          setErrorMsg('A soma dos valores dos compradores deve ser igual ao valor total da venda.');
          return;
        }
      }
      if (isPayingBillWithCard && (!selectedExpenseCard || (parseFloat(selectedExpenseCard.limit) || 0) <= 0)) {
        setErrorMsg('Selecione um cartão de crédito para lançar o pagamento da conta.');
        return;
      }
      if (txType === 'income' && !isSaleReceivable && purchaseDate <= new Date().toISOString().split('T')[0] && !incomeAccountId) {
        setErrorMsg('Selecione a conta bancária onde a receita foi recebida.');
        return;
      }
      if (txType === 'expense') {
        if (personSettlementEnabled && includeInPersonSettlement && !settlementPersonName.trim()) { setErrorMsg('Informe a pessoa ou instituição deste acerto.'); return; }
        if (installments < 1) { setErrorMsg("Preencha a quantidade de parcelas."); return; }
        if (isSplit && includeMe && myShare < -0.05) { setErrorMsg("A soma das divisões não pode ser maior que o valor total."); return; }
        if (isSplit && !includeMe && Math.abs(parsedTotalAmount - totalSplits) > 0.05) {
          setErrorMsg("Como você não participa da compra, a soma das divisões deve ser exatamente igual ao valor total."); return;
        }
      }

      setIsSaving(true); setErrorMsg('');

      try {
        const groupId = Date.now().toString();
        const numPeriods = installments;
        const isRecurring = txType === 'income' || expenseType === 'fixed';
        const selectedCard = selectedExpenseCard;
        
        let cardName = 'Pix/Débito';
        if (txType === 'income') cardName = 'Conta / Pix';
        else if (isPayingBillWithCard && selectedCard) cardName = `Pix/Boleto via ${selectedCard.name}`;
        else if (selectedCard) cardName = selectedCard.name;
        
        const finalMethodId = txType === 'income' ? 'pix' : (isPayingBillWithCard ? 'pix' : methodId);

        if (isPayingBillWithCard && selectedCard) {
          const sourceExpenseRef = doc(collection(db, 'users', user.uid, 'transactions'));
          const cardPaymentRefs = Array.from({ length: numPeriods }, () => doc(collection(db, 'users', user.uid, 'transactions')));
          const cardPaymentGroupId = `card-payment-${groupId}`;
          const batch = writeBatch(db);
          const sourceSplits = isSplit
            ? splits.filter(split => String(split.name || '').trim()).map(split => ({
                name: String(split.name || '').trim(),
                amount: parseFloat(split.amount) || 0,
                paid: split.paid || false
              }))
            : [];

          batch.set(sourceExpenseRef, {
            type: 'expense',
            desc,
            ...categoryData,
            observation: observation.trim(),
            totalAmount: parsedTotalAmount,
            myAmount: isSplit ? myShare : parsedTotalAmount,
            purchaseDate,
            date: purchaseDate,
            method: cardName,
            methodId: 'pix',
            splits: sourceSplits,
            groupId,
            status: 'paid',
            myPaid: true,
            paymentDate: purchaseDate,
            settlementAccountId: '',
            isCardPaidExpense: true,
            isPersonSettlement: personSettlementEnabled && includeInPersonSettlement,
            settlementPerson: personSettlementEnabled && includeInPersonSettlement ? settlementPersonName.trim() : '',
            settlementPaid: false,
            linkedCardTransactionIds: cardPaymentRefs.map(ref => ref.id),
            createdAt: new Date().toISOString()
          });

          const totalCents = Math.round(parsedTotalAmount * 100);
          const baseChargeCents = expenseType === 'fixed' ? totalCents : Math.floor(totalCents / numPeriods);
          const remainingCents = expenseType === 'fixed' ? 0 : totalCents - baseChargeCents * numPeriods;

          for (let i = 0; i < numPeriods; i++) {
            const cardChargeCents = expenseType === 'fixed' ? totalCents : baseChargeCents + (i < remainingCents ? 1 : 0);
            const cardChargeAmount = cardChargeCents / 100;
            const cardStatementDate = new Date(firstInstallmentDate + 'T12:00:00');
            cardStatementDate.setMonth(cardStatementDate.getMonth() + i);
            const cardDate = cardStatementDate.toISOString().split('T')[0];
            const suffix = numPeriods > 1 ? ` (${i + 1}/${numPeriods})` : '';

            batch.set(cardPaymentRefs[i], {
              type: 'expense',
              desc: `Pagamento de Pix/Boleto: ${desc}${suffix}`,
              ...categoryData,
              observation: observation.trim(),
              totalAmount: cardChargeAmount,
              myAmount: 0,
              purchaseDate,
              date: cardDate,
              method: selectedCard.name,
              methodId: selectedCard.id,
              splits: [],
              groupId: cardPaymentGroupId,
              status: 'pending',
              myPaid: true,
              paymentDate: '',
              settlementAccountId: '',
              isCardPaymentEntry: true,
              sourceExpenseId: sourceExpenseRef.id,
              createdAt: new Date().toISOString()
            });
          }
          await batch.commit();
        } else {
        for (let i = 0; i < numPeriods; i++) {
            let formattedDate;
            if (txType === 'income' || methodId === 'pix' || (selectedCard && !(selectedCard.limit > 0))) {
                const d = new Date(purchaseDate + 'T12:00:00'); d.setMonth(d.getMonth() + i); formattedDate = d.toISOString().split('T')[0];
            } else {
                const d = new Date(firstInstallmentDate + 'T12:00:00'); d.setMonth(d.getMonth() + i); formattedDate = d.toISOString().split('T')[0];
            }

            const suffix = numPeriods > 1 ? ` (${i + 1}/${numPeriods})` : '';
            const instTotalAmt = isRecurring ? parsedTotalAmount : (parsedTotalAmount / numPeriods);
            const instMyAmt = isRecurring ? (isSplit ? myShare : parsedTotalAmount) : ((isSplit ? myShare : parsedTotalAmount) / numPeriods);
            const isFuture = formattedDate > getLocalDateInputValue();
            const installmentIsReceivable = txType === 'income' && isSaleCategory && (!saleReceived || isFuture);
            const initialStatus = installmentIsReceivable ? 'pending' : (txType === 'income' ? (isFuture ? 'pending' : 'paid') : 'pending');

            const instSplits = installmentIsReceivable
              ? saleBuyers.map(buyer => ({ name: String(buyer.name || '').trim(), amount: buyer.amount, paid: false, isSaleReceivable: true }))
              : isSplit
                ? splits.filter(s => s.name).map(s => ({
                    name: String(s.name || ''),
                    amount: isRecurring ? (parseFloat(s.amount) || 0) : ((parseFloat(s.amount) || 0) / numPeriods),
                    paid: s.paid || false
                  }))
                : [];

            const newTx = {
              type: txType, desc: desc + suffix, ...categoryData, buyerName: isSaleCategory ? saleBuyers.map(buyer => String(buyer.name || '').trim()).join(', ') : '', saleBuyers: isSaleCategory ? saleBuyers.map(buyer => ({ name: String(buyer.name || '').trim(), amount: parseFloat(buyer.amount) || 0 })) : [], isSaleReceivable: installmentIsReceivable, observation: observation.trim(), totalAmount: instTotalAmt, myAmount: instMyAmt, purchaseDate: purchaseDate,
              date: formattedDate, method: cardName, methodId: finalMethodId, splits: instSplits, groupId, status: initialStatus,
              paymentDate: initialStatus === 'paid' && txType === 'income' ? formattedDate : '',
              settlementAccountId: initialStatus === 'paid' && txType === 'income' ? incomeAccountId : '',
              isPersonSettlement: txType === 'expense' && personSettlementEnabled && includeInPersonSettlement,
              settlementPerson: txType === 'expense' && personSettlementEnabled && includeInPersonSettlement ? settlementPersonName.trim() : '',
              settlementPaid: false,
              createdAt: new Date().toISOString()
            };
            await setDoc(doc(collection(db, 'users', user.uid, 'transactions')), newTx);
        }
        }
        
        setDesc(''); setCategory(''); setSubcategory(''); setObservation(''); setIncludeInPersonSettlement(false); setSettlementPersonName(''); setIncomeAccountId(defaultBankAccountId); setBillCreditCardId(''); setSaleBuyers([{ name: '', amount: 0, displayAmount: '' }]); setSaleAutoSplit(true); setSaleReceived(false); setAmount(''); setDisplayAmount(''); setInstallments(1); setIsSplit(false); setSplits([{ name: '', amount: 0, displayAmount: '', paid: false }]); setExpenseType('installment');
        setActiveTab('history');
      } catch (err) { console.error(err); setErrorMsg("Erro ao salvar."); } finally { setIsSaving(false); }
    };

    return (
      <div className="animate-fadeIn max-w-2xl mx-auto pb-8">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-6">Novo Lançamento</h2>
        
        <div className="flex bg-gray-200 dark:bg-gray-700 p-1 rounded-xl mb-6">
          <button onClick={() => { setTxType('expense'); setCategory(''); setSubcategory(''); }} className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${txType === 'expense' ? 'bg-white dark:bg-gray-600 text-red-600 dark:text-red-400 shadow' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}>Despesa (Gasto)</button>
          <button onClick={() => { setTxType('income'); setCategory(''); setSubcategory(''); }} className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${txType === 'income' ? 'bg-white dark:bg-gray-600 text-emerald-600 dark:text-emerald-400 shadow' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}>Receita (Ganho)</button>
        </div>

        <form onSubmit={handleSubmit} className={`p-6 rounded-xl shadow-sm border ${txType === 'income' ? 'bg-emerald-50/30 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800' : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'} space-y-5`}>
          {errorMsg && <div className="p-3 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded-lg text-sm">{errorMsg}</div>}
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Descrição</label>
              <input 
                 type="text" 
                 value={desc} 
                 onChange={e => setDesc(e.target.value)} 
                 placeholder={txType === 'income' ? "Ex: Salário, Venda" : "Ex: Mercado"} 
                 className="w-full p-3 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                 list="desc-suggestions"
              />
              <datalist id="desc-suggestions">
                {allDescriptions.map(d => <option key={d} value={d} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Valor Total</label>
              <div className="flex gap-2 relative">
                <input 
                  type="text" 
                  inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} 
                  value={displayAmount} 
                  onChange={e => {
                    const fmt = formatCurrencyEntry(e.target.value, currencyMaskEnabled);
                    setDisplayAmount(fmt);
                    setAmount(parseCurrencyToNumber(fmt, currencyMaskEnabled));
                  }} 
                  placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} 
                  className="w-full p-3 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-bold" 
                />
                <button type="button" onClick={() => setCalcTarget('main')} className="px-4 bg-gray-100 dark:bg-gray-600 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-500 transition-colors text-xl" title="Calculadora">🧮</button>
              </div>
            </div>
          </div>

          {isSaleCategory && (
            <div className="space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 dark:border-emerald-800/50 dark:bg-emerald-900/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">Compradores</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">O valor é dividido igualmente; você pode ajustar cada parte.</p>
                </div>
                <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300">
                  <input type="checkbox" checked={saleAutoSplit} onChange={e => setSaleAutoSplit(e.target.checked)} className="h-4 w-4 rounded text-emerald-600" />
                  Dividir igualmente
                </label>
              </div>
              <div className="space-y-2">
                <datalist id="sale-buyer-names-suggestions">
                  {allBuyerNames.map(name => <option key={name} value={name} />)}
                </datalist>
                {saleBuyers.map((buyer, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input required type="text" value={buyer.name} onChange={e => handleSaleBuyerChange(index, 'name', e.target.value)} placeholder={`Comprador ${index + 1}`} list="sale-buyer-names-suggestions" className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                    <input required type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} value={buyer.displayAmount || ''} onChange={e => handleSaleBuyerChange(index, 'displayAmount', e.target.value)} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} aria-label={`Valor devido pelo comprador ${index + 1}`} className="w-32 rounded-lg border border-gray-300 bg-white p-2.5 text-right text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                    {saleBuyers.length > 1 && <button type="button" onClick={() => handleRemoveSaleBuyer(index)} aria-label={`Remover comprador ${index + 1}`} className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30"><Icons.Trash size={16} /></button>}
                  </div>
                ))}
              </div>
              <button type="button" onClick={handleAddSaleBuyer} className="flex items-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-300"><Icons.Plus size={18} /> Adicionar comprador</button>
              <div className="flex justify-between border-t border-emerald-200 pt-2 text-xs dark:border-emerald-800">
                <span className="text-gray-600 dark:text-gray-400">Total distribuído</span>
                <strong className={Math.abs(totalSaleBuyerShares - parsedTotalAmount) <= 0.05 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>R$ {formatBRL(totalSaleBuyerShares)} de R$ {formatBRL(parsedTotalAmount)}</strong>
              </div>
              {purchaseDate <= getLocalDateInputValue() ? (
                <label className="flex cursor-pointer items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <input type="checkbox" checked={saleReceived} onChange={e => setSaleReceived(e.target.checked)} className="mt-0.5 h-4 w-4 rounded text-emerald-600" />
                  <span><strong className="block">Já recebi esta venda</strong><span className="text-xs text-gray-500 dark:text-gray-400">Ao marcar, a venda será registrada como recebida e o campo Conta onde recebeu ficará disponível. Sem marcar, os compradores aparecerão na aba Cobrar.</span></span>
                </label>
              ) : <p className="text-xs text-amber-700 dark:text-amber-300">Como a data é futura, os compradores e suas partes aparecerão na aba Cobrar.</p>}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Categoria</label>
            <select value={category} onChange={e => { setCategory(e.target.value); setSubcategory(''); }} className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
              <option value="">Selecione uma categoria</option>
              {categoryOptions.map((option: any) => <option key={option.id} value={option.name}>{option.name}{option.systemKey === 'sales' ? ' • Categoria especial de vendas' : ''}</option>)}
            </select>
            {selectedCategory && subcategoryOptions.length > 0 && <select value={subcategory} onChange={e => setSubcategory(e.target.value)} className="mt-2 w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
              <option value="">Sem subcategoria</option>
              {subcategoryOptions.map((option: any) => <option key={option.id} value={option.name}>{option.name}</option>)}
            </select>}
          </div>
          {txType === 'income' && !isSaleReceivable && purchaseDate <= new Date().toISOString().split('T')[0] && (
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Conta onde recebeu</label>
              <select required value={incomeAccountId} onChange={e => setIncomeAccountId(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                <option value="">Selecione uma conta</option>
                {bankAccounts.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Observação (opcional)</label>
            <input type="text" value={observation} onChange={e => setObservation(e.target.value)} placeholder="Detalhes adicionais" className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{txType === 'income' ? 'Data de Recebimento' : 'Data da Compra'}</label>
              <input type="date" value={purchaseDate} max={txType === 'income' && isSaleCategory && saleReceived ? getLocalDateInputValue() : undefined} onChange={e => {
                const nextDate = e.target.value;
                if (txType === 'income' && isSaleCategory && saleReceived && nextDate > getLocalDateInputValue()) {
                  setErrorMsg('Uma venda marcada como recebida não pode ter data futura.');
                  return;
                }
                setErrorMsg((previous: string) => previous === 'Uma venda marcada como recebida não pode ter data futura.' ? '' : previous);
                setPurchaseDate(nextDate);
              }} className="w-full p-3 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            
            {txType === 'expense' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Forma de Pagamento / Conta</label>
                <select value={methodId} onChange={e => { setMethodId(e.target.value); if (e.target.value === 'bill-credit') setExpenseType('installment'); }} className="w-full p-3 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="pix">Pix / Débito / Dinheiro</option>
                  <option value="bill-credit">Pix/Boleto pago com cartão de crédito</option>
                  <optgroup label="Minhas Contas e Cartões">
                    {availableCards.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </optgroup>
                </select>
                {isPayingBillWithCard && (
                  <div className="mt-3">
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Cartão usado para pagar</label>
                    <select required value={billCreditCardId} onChange={e => setBillCreditCardId(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                      <option value="">Selecione o cartão de crédito</option>
                      {creditCards.map((card: any) => <option key={card.id} value={card.id}>{card.name}</option>)}
                    </select>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">A despesa será efetivada agora; o valor será lançado na fatura do cartão.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-4 bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700 rounded-xl">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{txType === 'income' ? 'Repetir Receita?' : 'Qtd. de Parcelas / Meses'}</label>
              <select value={installments} onChange={e => setInstallments(Number(e.target.value))} className="w-full p-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg text-sm">
                <option value={1}>Não repetir (Mês único)</option>
                {[...Array(35)].map((_, i) => (
                  <option key={i+2} value={i+2}>{i+2} meses</option>
                ))}
              </select>
            </div>
            
            {txType === 'expense' && installments > 1 && !isPayingBillWithCard && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Comportamento do Valor</label>
                <select value={expenseType} onChange={e => setExpenseType(e.target.value)} className="w-full p-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg text-sm">
                  <option value="installment">Parcelado (Divide os {displayAmount || 'R$ 0,00'} em {installments}x)</option>
                  <option value="fixed">Fixo (Repete os {displayAmount || 'R$ 0,00'} em todos os {installments} meses)</option>
                </select>
              </div>
            )}

            {txType === 'expense' && selectedExpenseCard && (parseFloat(selectedExpenseCard.limit) || 0) > 0 && (
              <div className={installments > 1 ? "md:col-span-2" : ""}>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Vencimento (1ª Parcela)</label>
                <input type="date" value={firstInstallmentDate} onChange={e => setFirstInstallmentDate(e.target.value)} className="w-full p-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg text-sm" />
                <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">Calculado pelo dia de fechamento.</p>
              </div>
            )}
          </div>

          {txType === 'expense' && personSettlementEnabled && <section className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-800/50 dark:bg-indigo-900/20"><label className="flex cursor-pointer items-start gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100"><input type="checkbox" checked={includeInPersonSettlement} onChange={event => setIncludeInPersonSettlement(event.target.checked)} className="mt-0.5 h-4 w-4 rounded text-indigo-600" /><span>Incluir em acerto com pessoa ou instituição</span></label>{includeInPersonSettlement && <div className="mt-3"><label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Pessoa ou instituição</label><input required list="settlement-person-options" value={settlementPersonName} onChange={event => setSettlementPersonName(event.target.value)} placeholder="Ex.: Pai" className="w-full rounded-lg border border-gray-300 bg-white p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" /><datalist id="settlement-person-options">{allSettlementPeople.map(name => <option key={name} value={name} />)}</datalist><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Aparecerá em Cobrar › Acertos como valor a pagar.</p></div>}</section>}
          {txType === 'expense' && (
            <>
              <div className="pt-4 border-t border-gray-100 dark:border-gray-700">
                <div className="flex items-center justify-between mb-4">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={isSplit} onChange={e => setIsSplit(e.target.checked)} className="w-5 h-5 text-blue-600 rounded" />
                    <span className="font-bold text-gray-800 dark:text-gray-100">Dividir esta compra?</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded cursor-pointer">
                    <input type="checkbox" checked={includeMe} onChange={e => setIncludeMe(e.target.checked)} />
                    Eu também pago uma parte
                  </label>
                </div>

                {isSplit && (
                  <div className="p-5 bg-blue-50/50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/50 space-y-4">
                    <datalist id="split-names-suggestions">
                      {allSplitNames.map(n => <option key={n} value={n} />)}
                    </datalist>
                    {splits.map((split, index) => (
                      <div key={index} className="flex flex-col gap-2">
                        <div className="flex gap-3 items-start">
                          <div className="flex-1">
                            <input 
                               type="text" 
                               placeholder="Nome (Ex: Mãe)" 
                               value={split.name} 
                               onChange={e => handleSplitChange(index, 'name', e.target.value)} 
                               className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg text-sm outline-none" 
                               list="split-names-suggestions"
                            />
                          </div>
                          <div className="flex-1 flex gap-1 relative">
                            <input 
                              type="text" 
                              inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} 
                              placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} 
                              value={split.displayAmount || ''} 
                              onChange={e => handleSplitChange(index, 'displayAmount', e.target.value)} 
                              className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg text-sm outline-none font-medium" 
                            />
                            <button 
                              type="button" 
                              onClick={() => setCalcTarget(index)} 
                              className="px-2.5 bg-gray-100 dark:bg-gray-600 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-500 transition-colors text-lg flex items-center justify-center"
                              title="Calculadora para Divisão"
                            >
                              🧮
                            </button>
                          </div>
                          <button type="button" onClick={() => handleRemoveSplit(index)} className="p-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors">
                            <Icons.Trash size={16} />
                          </button>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400 cursor-pointer w-max pl-1">
                          <input type="checkbox" checked={split.paid || false} onChange={e => handleSplitChange(index, 'paid', e.target.checked)} className="rounded w-3.5 h-3.5 text-green-600 dark:text-green-500 border-gray-300 dark:border-gray-600 focus:ring-green-500 cursor-pointer" />
                          Esta pessoa já me pagou este valor (ex: via Pix)
                        </label>
                      </div>
                    ))}
                    
                    <button type="button" onClick={handleAddSplit} className="text-sm text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1">
                      <Icons.Plus size={20} /> Adicionar Pessoa
                    </button>

                    <div className="mt-4 pt-4 border-t border-blue-200 dark:border-blue-800 flex flex-col gap-1 text-sm">
                      <div className="flex justify-between">
                         <span className="text-gray-600 dark:text-gray-400">Terceiros assumem:</span>
                         <strong className="text-gray-800 dark:text-gray-100">R$ {formatBRL(totalSplits)}</strong>
                      </div>
                      {includeMe ? (
                        <div className="flex justify-between">
                           <span className="text-gray-600 dark:text-gray-400">Sua parte:</span>
                           <strong className={`text-base ${myShare < 0 ? 'text-red-600 dark:text-red-400' : 'text-blue-700 dark:text-blue-400'}`}>R$ {formatBRL(Math.max(0, myShare))}</strong>
                        </div>
                      ) : (
                        <div className="flex justify-between">
                           <span className="text-gray-600 dark:text-gray-400">Sua parte:</span>
                           <strong className="text-base text-gray-400 dark:text-gray-500">R$ 0,00 (Isento)</strong>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          <button type="submit" disabled={isSaving} className={`w-full text-white font-bold py-3.5 rounded-xl flex justify-center items-center gap-2 ${txType === 'income' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'} disabled:opacity-50`}>
            {isSaving ? 'Processando...' : (txType === 'income' ? 'Salvar Receita' : 'Salvar Despesa')}
          </button>
        </form>

        <CalculatorModal 
          isOpen={calcTarget !== null} 
          onClose={() => setCalcTarget(null)} 
          onApply={(val) => {
            const fmt = formatCurrencyValueForEntry(val, currencyMaskEnabled);
            if (calcTarget === 'main') {
              setDisplayAmount(fmt);
              setAmount(val);
            } else if (typeof calcTarget === 'number') {
              handleSplitChange(calcTarget, 'displayAmount', fmt);
            }
          }} 
        />
      </div>
    );
  };

  const CollectionsTab = () => {
    const [qrCodeModal, setQrCodeModal] = useState<any>(null);
    const [activeCollectionsView, setActiveCollectionsView] = useState<'collections' | 'settlements'>('collections');
    const [settlementMonth, setSettlementMonth] = useState(currentMonthStr);
    const [settlementModalOpen, setSettlementModalOpen] = useState(false);
    const [settlementDraft, setSettlementDraft] = useState<any>({ person: '', desc: '', amount: '', date: getLocalDateInputValue(), direction: 'advance_by_me' });
    const [settlementError, setSettlementError] = useState('');
    const [isSavingSettlement, setIsSavingSettlement] = useState(false);
    const [collectionPayment, setCollectionPayment] = useState<any>(null);
    const [collectionPaymentAccountId, setCollectionPaymentAccountId] = useState('');
    const [collectionPaymentDate, setCollectionPaymentDate] = useState('');
    const [selectedCollectionItems, setSelectedCollectionItems] = useState<Record<string, boolean>>({});
    const [filtersExpanded, setFiltersExpanded] = useState(false);
    const [collectionMonthOptionsOpen, setCollectionMonthOptionsOpen] = useState(false);
    const [collectionPersonOptionsOpen, setCollectionPersonOptionsOpen] = useState(false);
    useEffect(() => {
      if (!collectionMonthOptionsOpen) return;
      const selectedMonths = Array.isArray(filtersCollDraftRef.current.month)
        ? filtersCollDraftRef.current.month
        : [filtersCollDraftRef.current.month];
      const selectedMonth = selectedMonths.find(month => month && month !== 'all');
      if (!selectedMonth) return;
      const frame = window.requestAnimationFrame(() => {
        const selectedOption = Array.from(document.querySelectorAll<HTMLElement>('[data-collection-month-option]'))
          .find(element => element.dataset.collectionMonthOption === selectedMonth);
        selectedOption?.scrollIntoView({ block: 'nearest' });
      });
      return () => window.cancelAnimationFrame(frame);
    }, [collectionMonthOptionsOpen]);
    const collectionPersonTypeAheadRef = useRef({ term: '', timestamp: 0 });
    const [, forceDraftRender] = useState(0);
    const filtersCollDraft = filtersCollDraftRef.current;
    const setFiltersCollDraft = (updater: any) => {
      filtersCollDraftRef.current = typeof updater === 'function' ? updater(filtersCollDraftRef.current) : updater;
      forceDraftRender(version => version + 1);
    };
    const bankAccounts = cards.filter((card: any) => card.brand === 'Conta/Pix');
    const defaultBankAccountId = bankAccounts.find((card: any) => card.isDefaultAccount)?.id || '';
    const defaultPixCard = cards.find((card: any) => card.isDefaultPix) || null;
    const myPixKey = String(defaultPixCard?.pixKey || '').trim();
    const myPixInstitution = String(defaultPixCard?.name || '').trim();
    const settlementMonthKey = (value: any) => {
      const date = parseLocalDate(value);
      if (isNaN(date.getTime())) return '';
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    };
    const monthlySettlementExpenses = transactions.filter((tx: any) =>
      tx.isPersonSettlement && !tx.isCardPaymentEntry &&
      settlementMonthKey(tx.date) === settlementMonth
    );
    const monthlySettlementAdjustments = personSettlements.filter((entry: any) =>
      settlementMonthKey(entry.date) === settlementMonth
    );
    const settlementPeople = Array.from(new Set([
      ...monthlySettlementAdjustments.map((entry: any) => String(entry.person || '').trim()),
      ...monthlySettlementExpenses.map((tx: any) => String(tx.settlementPerson || '').trim())
    ].filter(Boolean))).sort((a: string, b: string) => a.localeCompare(b, 'pt-BR'));
    const settlementGroups = settlementPeople.reduce((groups: Record<string, any>, name: string) => {
      groups[name] = {
        expenses: monthlySettlementExpenses.filter((tx: any) => String(tx.settlementPerson || '').trim() === name),
        adjustments: monthlySettlementAdjustments.filter((entry: any) => String(entry.person || '').trim() === name),
        receivables: transactions.flatMap((tx: any) => (tx.isCardPaymentEntry ? [] : (tx.splits || []).map((split: any, index: number) => ({ tx, split, index }))))
          .filter((item: any) => String(item.split?.name || '').trim() === name && !item.split?.paid && settlementMonthKey(item.tx.date) !== '' && settlementMonthKey(item.tx.date) <= settlementMonth)
          .map((item: any) => ({
            id: `${item.tx.id}-split-${item.index}`,
            desc: item.tx.desc || 'Despesa compartilhada',
            amount: Number(item.split.amount) || 0,
            date: item.tx.date || item.tx.purchaseDate,
            method: item.tx.method || 'Pix/Conta',
            kind: 'collection'
          }))
      };
      return groups;
    }, {});
    const settlementDirectionLabels: Record<string, string> = { advance_by_me: 'Adiantamento meu · descontar', advance_by_person: 'Adiantamento da pessoa · somar ao que devo', i_owe: 'Eu devo', they_owe: 'Tenho a descontar', i_paid: 'Eu paguei', they_paid: 'A pessoa pagou' };
    const savePersonSettlement = async (event: any) => {
      event.preventDefault();
      const person = String(settlementDraft.person || '').trim();
      const desc = String(settlementDraft.desc || '').trim();
      const amount = parseCurrencyToNumber(settlementDraft.amount, currencyMaskEnabled);
      if (!user || !person || !desc || amount <= 0 || !settlementDraft.date) {
        setSettlementError('Informe a pessoa, a descrição, um valor maior que zero e a data.');
        return;
      }
      setIsSavingSettlement(true);
      setSettlementError('');
      try {
        await addDoc(collection(db, 'users', user.uid, 'personSettlements'), { person, desc, amount, date: settlementDraft.date, direction: settlementDraft.direction, createdAt: new Date().toISOString() });
        setSettlementDraft({ person, desc: '', amount: '', date: getLocalDateInputValue(), direction: 'advance_by_me' });
        setSettlementModalOpen(false);
      } catch (error) {
        console.error('Erro ao salvar acerto entre pessoas', error);
        setSettlementError('Não foi possível salvar o acerto. Tente novamente.');
      } finally { setIsSavingSettlement(false); }
    };
    const togglePersonExpenseSettlementPaid = async (tx: any) => {
      if (!user) return;
      try { await updateDoc(doc(db, 'users', user.uid, 'transactions', tx.id), { settlementPaid: !tx.settlementPaid, settlementPaidDate: tx.settlementPaid ? '' : getLocalDateInputValue() }); }
      catch (error) { console.error('Erro ao atualizar pagamento do acerto', error); }
    };
    const deletePersonSettlement = async (id: string) => {
      if (!user || !window.confirm('Deseja excluir este movimento do acerto?')) return;
      try { await deleteDoc(doc(db, 'users', user.uid, 'personSettlements', id)); }
      catch (error) { console.error('Erro ao excluir acerto entre pessoas', error); }
    };

    const availableMonths = Array.from(new Set((transactions || []).map(tx => {
        if (!tx?.date) return '';
        const d = parseLocalDate(tx.date);
        if (isNaN(d.getTime())) return '';
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }))).filter(m => m !== '').sort() as string[];

    const defaultCollectionsMonth = availableMonths.includes(currentMonthStr)
      ? currentMonthStr
      : (availableMonths[availableMonths.length - 1] || currentMonthStr);

    const toggleCollectionMonthFilter = (month: string) => setFiltersCollDraft((prev: any) => {
      const selected = Array.isArray(prev.month) ? prev.month : [prev.month || 'all'];
      if (month === 'all') return { ...prev, month: selected.includes('all') ? [] : ['all'] };
      const base = selected.includes('all') ? [] : selected;
      const next = base.includes(month) ? base.filter((value: string) => value !== month) : [...base, month];
      return { ...prev, month: next };
    });
    const toggleCollectionPersonFilter = (person: string) => setFiltersCollDraft((prev: any) => {
      const selected = Array.isArray(prev.person) ? prev.person : [prev.person || 'all'];
      if (person === 'all') return { ...prev, person: selected.includes('all') ? [] : ['all'] };
      const base = selected.includes('all') ? [] : selected;
      const next = base.includes(person) ? base.filter((value: string) => value !== person) : [...base, person];
      return { ...prev, person: next };
    });
    const filterStatus = filtersCollDraft.status;
    const setFilterStatus = (status: string) => setFiltersCollDraft(prev => ({ ...prev, status }));
    const hasCollectionFilters = (value: any) => {
      const months = Array.isArray(value.month) ? value.month : [value.month];
      const people = Array.isArray(value.person) ? value.person : [value.person];
      return months.length !== 1 || months[0] !== defaultCollectionsMonth || people.length !== 1 || people[0] !== 'all' || value.status !== 'all' || String(value.description || '').trim() !== '';
    };
    const resetCollectionFilters = () => {
      const reset = { month: [defaultCollectionsMonth], person: ['all'], status: 'all', description: '' };
      setFiltersColl(reset);
      setFiltersCollDraft(reset);
    };

    useEffect(() => {
      const isDefaultMonth = (value: any) => Array.isArray(value) && value.length === 1 && value[0] === currentMonthStr;
      if (isDefaultMonth(filtersColl.month) && defaultCollectionsMonth !== currentMonthStr) {
        setFiltersColl(prev => isDefaultMonth(prev.month) ? { ...prev, month: [defaultCollectionsMonth] } : prev);
        setFiltersCollDraft((prev: any) => isDefaultMonth(prev.month) ? { ...prev, month: [defaultCollectionsMonth] } : prev);
      }
    }, [filtersColl.month, currentMonthStr, defaultCollectionsMonth]);

    const debtsByPerson: any = {};
    
    const filteredTransactions = (transactions || []).filter(tx => {
        if (tx?.isCardPaymentEntry) return false;
        if (!tx?.date) return false;
        const d = parseLocalDate(tx.date);
        if (isNaN(d.getTime())) return false;
        const txMonthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const selectedMonths = Array.isArray(filtersColl.month) ? filtersColl.month : [filtersColl.month || 'all'];
        if (!selectedMonths.includes('all') && !selectedMonths.includes(txMonthStr)) return false;
        const descriptionQuery = filtersColl.description.trim().toLocaleLowerCase('pt-BR');
        if (descriptionQuery && !String(tx.desc || '').toLocaleLowerCase('pt-BR').includes(descriptionQuery)) return false;
        return true;
    });

    filteredTransactions.forEach(tx => {
      if(tx.splits) {
        tx.splits.forEach((split: any, splitIndex: number) => {
          if (!split?.name) return;
          if (!debtsByPerson[split.name]) debtsByPerson[split.name] = [];
          debtsByPerson[split.name].push({ 
            txId: tx.id,
            splitIndex: splitIndex,
            desc: tx.desc || '', 
            amount: split.amount || 0, 
            date: tx.date || '',
            transactionDate: tx.purchaseDate || tx.date || '',
            method: tx.method || 'Pix/Conta',
            paid: split.paid || false,
            receivedAccountId: split.receivedAccountId || '',
            receivedDate: split.receivedDate || ''
          });
        });
      }
    });

    filteredTransactions.forEach(tx => {
      if (tx.type === 'expense' && (parseFloat(tx.myAmount) || 0) > 0) {
        if (!debtsByPerson['Eu']) debtsByPerson['Eu'] = [];
        debtsByPerson['Eu'].push({
          txId: tx.id,
          splitIndex: -1,
          desc: tx.desc || '',
          amount: parseFloat(tx.myAmount) || 0,
          date: tx.date || '',
          transactionDate: tx.purchaseDate || tx.date || '',
          method: tx.method || 'Pix/Conta',
          paid: tx.myPaid || false
        });
      }
    });

    const allPeopleNames = Array.from(new Set((transactions || []).filter((tx: any) => !tx?.isCardPaymentEntry).flatMap((tx: any) => [
      ...(Array.isArray(tx?.splits) ? tx.splits.map((split: any) => String(split?.name || '').trim()).filter(Boolean) : []),
      ...(tx?.type === 'expense' && (parseFloat(tx?.myAmount) || 0) > 0 ? ['Eu'] : [])
    ]))).sort((a: string, b: string) => a.localeCompare(b, 'pt-BR'));
    const getCollectionMultiSelectLabel = (selectedValue: any, allLabel: string, selectedLabel: string, options: Array<{ value: string; label: string }>) => {
      const selected = Array.isArray(selectedValue) ? selectedValue : [selectedValue || 'all'];
      if (!selected.length || selected.includes('all')) return allLabel;
      if (selected.length === 1) return options.find(option => option.value === selected[0])?.label || selected[0];
      return `${selected.length} ${selectedLabel}`;
    };
    const collectionMonthOptions = [
      { value: 'all', label: 'Todos os meses' },
      ...availableMonths.slice().reverse().map(month => { const [y, m] = month.split('-'); return { value: month, label: `${m}/${y}` }; })
    ];
    const collectionPersonOptions = [
      { value: 'all', label: 'Todas as pessoas' },
      ...allPeopleNames.map(name => ({ value: name, label: name }))
    ];
    const handleCollectionPersonTypeAhead = (event: any) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || event.key === ' ') return;
      event.preventDefault();
      const normalizeForPersonSearch = (value: string) => Array.from(value.normalize('NFD')).filter(character => { const code = character.codePointAt(0) || 0; return code < 768 || code > 879; }).join('').toLocaleLowerCase('pt-BR');
      const now = Date.now();
      const previous = collectionPersonTypeAheadRef.current;
      let term = now - previous.timestamp < 900 ? previous.term + normalizeForPersonSearch(event.key) : normalizeForPersonSearch(event.key);
      let matchingOption = collectionPersonOptions.find(option => normalizeForPersonSearch(option.label).startsWith(term));
      if (!matchingOption && term.length > 1) {
        term = normalizeForPersonSearch(event.key);
        matchingOption = collectionPersonOptions.find(option => normalizeForPersonSearch(option.label).startsWith(term));
      }
      collectionPersonTypeAheadRef.current = { term, timestamp: now };
      if (!matchingOption) return;
      const matchingElement = Array.from(document.querySelectorAll<HTMLElement>('[data-collection-person-option]'))
        .find(element => element.dataset.collectionPersonOption === matchingOption?.value);
      matchingElement?.scrollIntoView({ block: 'nearest' });
    };
    const selectedPeople = Array.isArray(filtersColl.person) ? filtersColl.person : [filtersColl.person || 'all'];
    const peopleToRender = Object.keys(debtsByPerson).filter(name => selectedPeople.includes('all') || selectedPeople.includes(name));

    const openCollectionPayment = (name: string, items: any[]) => {
      const today = new Date();
      setCollectionPayment({ name, items });
      setCollectionPaymentAccountId(defaultBankAccountId);
      setCollectionPaymentDate(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`);
    };

    const toggleSplitPaid = async (txId: string, splitIndex: number, currentStatus: boolean) => {
      if (!user) return;
      try {
        const tx = transactions.find(t => t.id === txId);
        if (!tx) return;
        if (splitIndex === -1) {
          await updateDoc(doc(db, 'users', user.uid, 'transactions', txId), { myPaid: !currentStatus });
          return;
        }
        const updatedSplits = [...(tx.splits || [])];
        if (currentStatus) {
          updatedSplits[splitIndex] = { ...updatedSplits[splitIndex], paid: false, receivedAccountId: '', receivedDate: '' };
          const changes: any = { splits: updatedSplits };
          if (updatedSplits[splitIndex]?.isSaleReceivable) {
            changes.status = 'pending';
            changes.settlementAccountId = '';
            changes.paymentDate = '';
          }
          await updateDoc(doc(db, 'users', user.uid, 'transactions', txId), changes);
          return;
        }
        const split = updatedSplits[splitIndex];
        if (!split) return;
        openCollectionPayment(split.name || '', [{
          txId,
          splitIndex,
          desc: tx.desc || '',
          amount: split.amount || 0,
          date: tx.date || '',
          paid: false
        }]);
      } catch (err) { console.error(err); }
    };

    const collectionItemKey = (name: string, item: any) => `${name}|${item.txId}|${item.splitIndex}`;
    const clearCollectionSelection = (name: string, items: any[]) => {
      setSelectedCollectionItems(previous => {
        const next = { ...previous };
        items.forEach(item => { delete next[collectionItemKey(name, item)]; });
        return next;
      });
    };
    const toggleCollectionItemSelection = (name: string, item: any) => {
      const key = collectionItemKey(name, item);
      setSelectedCollectionItems(previous => ({ ...previous, [key]: !previous[key] }));
    };
    const setAllCollectionItemsSelected = (name: string, items: any[], selected: boolean) => {
      setSelectedCollectionItems(previous => {
        const next = { ...previous };
        items.forEach(item => {
          const key = collectionItemKey(name, item);
          if (selected) next[key] = true;
          else delete next[key];
        });
        return next;
      });
    };

    const handleMarkPersonPaid = async (name: string, items: any[]) => {
      if (!user) return;
      const unpaidItems = items.filter(item => !item.paid);
      if (!unpaidItems.length) return;
      if (name !== 'Eu') {
        openCollectionPayment(name, unpaidItems);
        return;
      }
      try {
        const updatesByTransaction = new Map<string, any>();
        unpaidItems.forEach(item => {
          const tx = transactions.find(t => t.id === item.txId);
          if (tx && item.splitIndex === -1) updatesByTransaction.set(tx.id, { myPaid: true });
        });
        await Promise.all(Array.from(updatesByTransaction.entries()).map(([txId, changes]) =>
          updateDoc(doc(db, 'users', user.uid, 'transactions', txId), changes)
        ));
        clearCollectionSelection(name, unpaidItems);
      } catch (err) { console.error(err); }
    };

    const handleConfirmCollectionPayment = async (e: any) => {
      e.preventDefault();
      if (!user || !collectionPayment || !collectionPaymentAccountId || !collectionPaymentDate) return;
      try {
        const updatesByTransaction = new Map<string, any>();
        collectionPayment.items.forEach((item: any) => {
          const tx = transactions.find(t => t.id === item.txId);
          if (!tx || item.splitIndex < 0) return;
          const changes = updatesByTransaction.get(tx.id) || { splits: (tx.splits || []).map((split: any) => ({ ...split })) };
          const split = changes.splits[item.splitIndex];
          if (split) {
            changes.splits[item.splitIndex] = {
              ...split,
              paid: true,
              receivedAccountId: collectionPaymentAccountId,
              receivedDate: collectionPaymentDate
            };
            if (split.isSaleReceivable) {
              const saleSplits = changes.splits.filter((saleSplit: any) => saleSplit?.isSaleReceivable);
              changes.status = saleSplits.length > 0 && saleSplits.every((saleSplit: any) => saleSplit.paid) ? 'paid' : 'pending';
              changes.settlementAccountId = '';
              changes.paymentDate = '';
            }
            updatesByTransaction.set(tx.id, changes);
          }
        });
        await Promise.all(Array.from(updatesByTransaction.entries()).map(([txId, changes]) =>
          updateDoc(doc(db, 'users', user.uid, 'transactions', txId), changes)
        ));
        clearCollectionSelection(collectionPayment.name, collectionPayment.items);
        setCollectionPayment(null);
      } catch (err) { console.error('Erro ao registrar recebimento', err); }
    };

    const handleWhatsApp = (name: string, items: any[]) => {
      const unpaidItems = items.filter(i => !i.paid);
      if (unpaidItems.length === 0) return;

      const total = unpaidItems.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
      const itemsByDueDate = unpaidItems.reduce<Record<string, any[]>>((groups, item: any) => {
        const dueDate = String(item.date || '');
        if (!groups[dueDate]) groups[dueDate] = [];
        groups[dueDate].push(item);
        return groups;
      }, {});
      const recipientName = String(name || '').trim();
      const greetingName = recipientName && recipientName !== 'Eu' ? ` ${recipientName}` : '';
      let text = `👋 Olá${greetingName}! Aqui está o resumo das suas contas comigo:\n\n`;
      (Object.entries(itemsByDueDate) as [string, any[]][])
        .sort(([dateA], [dateB]) => parseLocalDate(dateA).getTime() - parseLocalDate(dateB).getTime())
        .forEach(([dueDate, dueItems]) => {
          const dueTotal = dueItems.reduce((sum: number, item: any) => sum + (parseFloat(item.amount) || 0), 0);
          const itemSummary = dueItems.map((item: any) => `• ${item.desc}: R$ ${formatBRL(item.amount)}`).join('\n');
          text += `📅 *Dia: ${formatLocalDate(dueDate)} - Total: R$ ${formatBRL(dueTotal)}*\n`;
          text += `${itemSummary}\n\n`;
        });
      text += `💰 *Total a pagar: R$ ${formatBRL(total)}*`;

      if (myPixKey) {
         text += `\n\n📌 Chave PIX: ${myPixKey}`;
         if (myPixInstitution) text += `\n${myPixInstitution}`;
      }
      text += `\n\n💢 Favor encaminhar comprovante após o pagamento.\nObrigada, Deus abençoe 🙏`;

      const whatsappUrl = new URL('https://api.whatsapp.com/send');
      whatsappUrl.searchParams.set('text', text);
      window.open(whatsappUrl.toString(), '_blank', 'noopener,noreferrer');
    };

    const openQrCode = (name: string, items: any[]) => {
      const unpaidItems = items.filter(i => !i.paid);
      const total = unpaidItems.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
      
      if (!myPixKey) {
         alert("Configure uma Chave Pix Padrão na aba Cartões para gerar o QR Code.");
         return;
      }
      
      if (total > 0) {
        const payloadStr = generatePixPayload(myPixKey, total, user?.displayName || 'Recebedor');
        setQrCodeModal({ name, total, payload: payloadStr });
      }
    };

    return (
      <div className="animate-fadeIn pb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Fechamento e Cobranças</h2>
          {personSettlementEnabled && <div className="order-3 flex w-full rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
            <button type="button" onClick={() => setActiveCollectionsView('collections')} className={activeCollectionsView === 'collections' ? 'flex-1 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-blue-700 shadow-sm dark:bg-gray-700 dark:text-blue-300' : 'flex-1 rounded-lg px-3 py-2 text-sm font-semibold text-gray-500 dark:text-gray-400'}>Cobrar</button>
            <button type="button" onClick={() => setActiveCollectionsView('settlements')} className={activeCollectionsView === 'settlements' ? 'flex-1 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-indigo-700 shadow-sm dark:bg-gray-700 dark:text-indigo-300' : 'flex-1 rounded-lg px-3 py-2 text-sm font-semibold text-gray-500 dark:text-gray-400'}>Acertos</button>
          </div>}
          {(!personSettlementEnabled || activeCollectionsView === 'collections') && <div className="flex items-center gap-2">
            <button type="button" onClick={() => setCollectionSortDirection(direction => direction === 'asc' ? 'desc' : 'asc')} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">{collectionSortDirection === 'asc' ? <Icons.ChevronUp size={15} /> : <Icons.ChevronDown size={15} />}<span>{collectionSortDirection === 'asc' ? 'Mais antigas' : 'Mais recentes'}</span></button>
            <button type="button" onClick={() => setFiltersExpanded(open => !open)} className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"><Icons.Filter size={14} /> Filtros</button>
            {(hasCollectionFilters(filtersColl) || hasCollectionFilters(filtersCollDraft)) && <button type="button" onClick={resetCollectionFilters} className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors dark:bg-blue-900/30 dark:text-blue-300">Limpar Filtros</button>}
          </div>}
        </div>

        {personSettlementEnabled && activeCollectionsView === 'settlements' && <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Acertos entre pessoas e instituições</h3><p className="text-xs text-gray-500 dark:text-gray-400">Despesas marcadas aparecem em A pagar; cobranças abertas da aba Cobrar entram em Descontar. Use ajustes somente para adiantamentos.</p></div><button type="button" onClick={() => { setSettlementError(''); setSettlementModalOpen(true); }} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white">+ Novo ajuste</button></div>
          <div className="flex items-center justify-center gap-3 rounded-lg border border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-800">
            <button type="button" onClick={() => { const date = new Date(`${settlementMonth}-01T12:00:00`); date.setMonth(date.getMonth() - 1); setSettlementMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`); }} aria-label="Mês anterior" className="rounded px-3 py-1 text-lg font-bold text-gray-600 dark:text-gray-300">‹</button>
            <input type="month" value={settlementMonth} onChange={event => setSettlementMonth(event.target.value)} aria-label="Mês do acerto" className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
            <button type="button" onClick={() => { const date = new Date(`${settlementMonth}-01T12:00:00`); date.setMonth(date.getMonth() + 1); setSettlementMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`); }} aria-label="Próximo mês" className="rounded px-3 py-1 text-lg font-bold text-gray-600 dark:text-gray-300">›</button>
          </div>
          <p className="rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">A despesa continua registrada normalmente. O vínculo só organiza o acerto; ajustes registram adiantamentos e não alteram saldos financeiros.</p>
          {Object.keys(settlementGroups).length === 0 ? <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800">Nenhuma despesa marcada e nenhum adiantamento cadastrado.</div> : <div className="space-y-4">{Object.entries(settlementGroups).sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([person, group]: [string, any]) => {
            const pagar = [...group.expenses.map((tx: any) => ({ id: tx.id, desc: tx.desc || 'Despesa', amount: Number(tx.totalAmount) || 0, date: tx.purchaseDate || tx.date, paid: Boolean(tx.settlementPaid), kind: 'expense', tx })), ...group.adjustments.filter((x: any) => ['advance_by_person', 'i_owe', 'they_paid'].includes(x.direction)).map((x: any) => ({ id: x.id, desc: x.desc || 'Adiantamento', amount: Number(x.amount) || 0, date: x.date, kind: 'adjustment', entry: x }))];
            const descontar = [
              ...group.adjustments.filter((x: any) => ['advance_by_me', 'they_owe', 'i_paid'].includes(x.direction)).map((x: any) => ({ id: x.id, desc: x.desc || 'Adiantamento', amount: Number(x.amount) || 0, date: x.date, kind: 'adjustment', entry: x })),
              ...group.receivables
            ];
            const pagarTotal = pagar.filter((x: any) => !x.paid).reduce((sum: number, x: any) => sum + x.amount, 0);
            const descontarTotal = descontar.reduce((sum: number, x: any) => sum + x.amount, 0);
            const net = pagarTotal - descontarTotal;
            const rows = (items: any[]) => items.length ? items.map((x: any) => <div key={x.id} className="flex items-center justify-between gap-2 border-b border-gray-100 py-2 text-xs last:border-0 dark:border-gray-700"><div className="min-w-0"><span className={x.paid ? 'block truncate text-gray-500 line-through' : 'block truncate font-medium text-gray-700 dark:text-gray-200'}>{x.desc}</span><span className="text-[10px] text-gray-500">{formatLocalDate(x.date)}{x.kind === 'adjustment' ? ' · ' + (settlementDirectionLabels[x.entry.direction] || 'Ajuste') : x.kind === 'collection' ? ' · Cobrar' + (x.method ? ' · ' + x.method : '') : ' · Despesa'}</span></div><div className="flex shrink-0 items-center gap-2"><strong>R$ {formatBRL(x.amount)}</strong>{x.kind === 'expense' ? <button type="button" onClick={() => togglePersonExpenseSettlementPaid(x.tx)} className="rounded bg-gray-100 px-2 py-1 text-[10px] dark:bg-gray-700">{x.paid ? 'Reabrir' : 'Marcar pago'}</button> : x.kind === 'adjustment' ? <button type="button" onClick={() => deletePersonSettlement(x.id)} className="text-red-500">×</button> : <span className="rounded bg-blue-50 px-2 py-1 text-[10px] text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">Cobrar</span>}</div></div>) : <p className="py-3 text-xs text-gray-400">Nenhum item</p>;
            return <article key={person} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800"><h4 className="border-b border-gray-200 px-4 py-3 font-bold dark:border-gray-700">{person}</h4><div className="grid grid-cols-1 divide-y md:grid-cols-2 md:divide-x md:divide-y-0"><div className="p-4"><div className="mb-2 flex justify-between text-xs font-bold"><span>A PAGAR</span><span>R$ {formatBRL(pagarTotal)}</span></div>{rows(pagar)}</div><div className="p-4"><div className="mb-2 flex justify-between text-xs font-bold"><span>DESCONTAR</span><span>R$ {formatBRL(descontarTotal)}</span></div>{rows(descontar)}</div></div><div className="flex justify-end border-t border-gray-200 bg-gray-50 p-3 text-sm dark:border-gray-700 dark:bg-gray-900/40"><strong>{net > 0.005 ? 'Total a pagar' : net < -0.005 ? 'Total a receber' : 'Total'}: R$ {formatBRL(Math.abs(net))}</strong></div></article>;
          })}</div>}
        </section>}
        {(!personSettlementEnabled || activeCollectionsView === 'collections') && <>
        {filtersExpanded && <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <label className="mb-1 block text-xs font-bold text-gray-600 dark:text-gray-300">Meses</label>
            <button type="button" onClick={() => setCollectionMonthOptionsOpen(open => !open)} aria-expanded={collectionMonthOptionsOpen} className="flex w-full items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
              <span className="truncate">{getCollectionMultiSelectLabel(filtersCollDraft.month, 'Todos os meses', 'meses selecionados', collectionMonthOptions)}</span>
              <Icons.ChevronDown size={15} className={collectionMonthOptionsOpen ? 'ml-2 shrink-0 rotate-180' : 'ml-2 shrink-0'} />
            </button>
            {collectionMonthOptionsOpen && <div className="absolute left-0 right-0 z-30 mt-1 max-h-52 space-y-2 overflow-y-auto rounded-lg border border-gray-200 bg-white p-2 shadow-xl dark:border-gray-600 dark:bg-gray-800">
              {collectionMonthOptions.map(option => <label key={option.value} data-collection-month-option={option.value} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-gray-700">
                <input type="checkbox" checked={(Array.isArray(filtersCollDraft.month) ? filtersCollDraft.month : [filtersCollDraft.month]).includes(option.value)} onChange={() => toggleCollectionMonthFilter(option.value)} className="h-4 w-4 rounded text-blue-600" />
                <span>{option.label}</span>
              </label>)}
            </div>}
          </div>
          <div className="relative">
            <label className="mb-1 block text-xs font-bold text-gray-600 dark:text-gray-300">Pessoas</label>
            <button type="button" onClick={() => setCollectionPersonOptionsOpen(open => !open)} onKeyDown={collectionPersonOptionsOpen ? handleCollectionPersonTypeAhead : undefined} aria-expanded={collectionPersonOptionsOpen} aria-haspopup="listbox" className="flex w-full items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
              <span className="truncate">{getCollectionMultiSelectLabel(filtersCollDraft.person, 'Todas as pessoas', 'pessoas selecionadas', collectionPersonOptions)}</span>
              <Icons.ChevronDown size={15} className={collectionPersonOptionsOpen ? 'ml-2 shrink-0 rotate-180' : 'ml-2 shrink-0'} />
            </button>
            {collectionPersonOptionsOpen && <div autoFocus tabIndex={0} aria-label="Opções de pessoas. Digite uma letra para ir até o primeiro nome correspondente." onKeyDown={handleCollectionPersonTypeAhead} className="absolute left-0 right-0 z-30 mt-1 max-h-52 space-y-2 overflow-y-auto rounded-lg border border-gray-200 bg-white p-2 shadow-xl outline-none dark:border-gray-600 dark:bg-gray-800">
              {collectionPersonOptions.map(option => <label key={option.value} data-collection-person-option={option.value} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-gray-700">
                <input type="checkbox" checked={(Array.isArray(filtersCollDraft.person) ? filtersCollDraft.person : [filtersCollDraft.person]).includes(option.value)} onChange={() => toggleCollectionPersonFilter(option.value)} className="h-4 w-4 rounded text-blue-600" />
                <span>{option.label}</span>
              </label>)}
            </div>}
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Status</label>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">Todos</option>
              <option value="pending">Só Pendentes</option>
              <option value="paid">Só Pagos</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Descrição</label>
            <input type="search" value={filtersCollDraft.description} onChange={e => setFiltersCollDraft(prev => ({ ...prev, description: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setFiltersColl(filtersCollDraftRef.current); } }} placeholder="Buscar: Tablet, Mercado..." className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="col-span-full flex justify-end">
            <button type="button" onClick={() => setFiltersColl(filtersCollDraft)} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700">Aplicar</button>
          </div>
        </div>}
        
        {peopleToRender.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 p-8 rounded-xl border border-gray-200 dark:border-gray-700 text-center">
            <p className="text-gray-500 dark:text-gray-400 font-medium">Nenhum valor encontrado com estes filtros.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {peopleToRender.map(name => {
              const items = debtsByPerson[name];
              const filteredItems = items.filter((i: any) => {
                if (filtersColl.status === 'pending') return !i.paid;
                if (filtersColl.status === 'paid') return i.paid;
                return true;
              }).sort((a: any, b: any) => {
                const dateA = String(a.transactionDate || a.date || '');
                const dateB = String(b.transactionDate || b.date || '');
                const comparison = dateA.localeCompare(dateB);
                return collectionSortDirection === 'asc' ? comparison : -comparison;
              });

              if (filteredItems.length === 0) return null;

              const unpaidItems = filteredItems.filter((i: any) => !i.paid);
              const selectedItems = unpaidItems.filter((item: any) => selectedCollectionItems[collectionItemKey(name, item)]);
              const totalSelected = selectedItems.reduce((sum: number, item: any) => sum + (parseFloat(item.amount) || 0), 0);
              const allUnpaidSelected = unpaidItems.length > 0 && selectedItems.length === unpaidItems.length;
              const totalOriginal = items.reduce((sum: number, item: any) => sum + (parseFloat(item.amount) || 0), 0);
              const totalOwed = items.filter((item: any) => !item.paid).reduce((sum: number, item: any) => sum + (parseFloat(item.amount) || 0), 0);
              const isAllPaid = items.length > 0 && items.every((item: any) => item.paid);

              return (
                <div key={name} className="bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 mb-3 dark:border-gray-700">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-lg text-gray-800 dark:text-gray-100">{name}</h3>
                      {isAllPaid && <span className="rounded-lg bg-green-100 px-2 py-1 text-[10px] font-bold text-green-700 dark:bg-green-900/30 dark:text-green-400">Tudo pago</span>}
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-gray-500 dark:text-gray-400">Total devido: <strong className="text-gray-700 dark:text-gray-300">R$ {formatBRL(totalOriginal)}</strong></p>
                      <p className="text-xs font-bold text-blue-600 dark:text-blue-400">Restante: R$ {formatBRL(totalOwed)}</p>
                    </div>
                  </div>
                  {unpaidItems.length > 0 && (
                    <div className="mb-2 flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-2 py-1.5 text-xs dark:bg-gray-900/40">
                      <label className="flex cursor-pointer items-center gap-2 font-medium text-gray-700 dark:text-gray-300">
                        <input type="checkbox" checked={allUnpaidSelected} onChange={e => setAllCollectionItemsSelected(name, unpaidItems, e.target.checked)} className="h-4 w-4 rounded text-blue-600 focus:ring-blue-500" />
                        Selecionar todos os lançamentos em aberto
                      </label>
                      <span className="shrink-0 font-bold text-blue-700 dark:text-blue-300">Selecionado: R$ {formatBRL(totalSelected)}</span>
                    </div>
                  )}
                  <div className="space-y-2 mb-4">
                    {filteredItems.map((item: any) => (
                      <div key={collectionItemKey(name, item)} className={`flex justify-between items-center text-sm p-2 rounded-lg ${item.paid ? 'bg-gray-50 dark:bg-gray-900/50 opacity-60' : 'bg-blue-50/30 dark:bg-blue-900/20'}`}>
                        <div className="flex items-center gap-3 overflow-hidden">
                          {item.paid ? (
                            <button type="button" onClick={() => toggleSplitPaid(item.txId, item.splitIndex, true)} title="Desfazer pagamento" aria-label={`Desfazer pagamento de ${item.desc}`} className="flex shrink-0 items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold text-green-700 hover:bg-green-100 dark:text-green-400 dark:hover:bg-green-900/30">
                              <Icons.Check size={14} /> Pago
                            </button>
                          ) : (
                            <input type="checkbox" checked={!!selectedCollectionItems[collectionItemKey(name, item)]} onChange={() => toggleCollectionItemSelection(name, item)} aria-label={`Selecionar ${item.desc}`} className="w-4 h-4 text-blue-600 dark:text-blue-500 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500 cursor-pointer flex-shrink-0" />
                          )}
                          <div className="min-w-0">
                            <span className={`block truncate ${item.paid ? 'line-through text-gray-500 dark:text-gray-500' : 'text-gray-700 dark:text-gray-200 font-medium'}`}>
                              {item.desc}
                            </span>
                            <span className="block truncate text-[10px] text-gray-500 dark:text-gray-400">
                              {formatLocalDate(item.transactionDate || item.date)}{item.method ? ' • ' + item.method : ''}
                            </span>
                          </div>
                        </div>
                        <span className={`${item.paid ? 'line-through text-gray-400 dark:text-gray-500' : 'text-gray-800 dark:text-gray-100 font-medium'}`}>
                          R$ {formatBRL(item.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                  {!isAllPaid && (
                    <div className="flex gap-2">
                       <button type="button" onClick={() => handleWhatsApp(name, selectedItems.length > 0 ? selectedItems : filteredItems)} className="flex-1 bg-[#25D366] hover:bg-[#20b858] text-white py-2.5 rounded-lg flex justify-center items-center gap-2 font-medium transition-colors">
                         <Icons.Message size={20} /> Cobrar
                       </button>
                       <button type="button" onClick={() => openQrCode(name, selectedItems.length > 0 ? selectedItems : filteredItems)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg flex justify-center items-center gap-2 font-medium transition-colors">
                          <Icons.QrCode size={20} />
                       </button>
                       <button type="button" disabled={selectedItems.length === 0} onClick={() => handleMarkPersonPaid(name, selectedItems)} className="bg-green-600 hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50 text-white px-3 py-2.5 rounded-lg flex justify-center items-center gap-2 font-medium transition-colors text-xs">
                          <Icons.Check size={18} /> Efetivar
                       </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        </>}

        {settlementModalOpen && createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-black/60 p-3 dark:bg-black/80"><form onSubmit={savePersonSettlement} role="dialog" aria-modal="true" className="my-auto max-h-[95vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-gray-700 dark:bg-gray-800">
            <div className="flex items-center justify-between"><h3 className="font-bold text-gray-800 dark:text-gray-100">Novo ajuste de adiantamento</h3><button type="button" onClick={() => setSettlementModalOpen(false)} className="px-2 py-1 font-bold text-gray-400">✕</button></div><p className="text-xs text-gray-500 dark:text-gray-400">Despesas comuns devem ser cadastradas em Novo Lançamento. Use este formulário somente para adiantamentos.</p>
            <div><label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Pessoa</label><input required list="settlement-person-options" value={settlementDraft.person} onChange={event => setSettlementDraft((previous: any) => ({ ...previous, person: event.target.value }))} placeholder="Ex.: Pai" className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" /><datalist id="settlement-person-options">{allSettlementPeople.map(name => <option key={name} value={name} />)}</datalist></div>
            <div><label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Tipo de movimento</label><select value={settlementDraft.direction} onChange={event => setSettlementDraft((previous: any) => ({ ...previous, direction: event.target.value }))} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"><option value="advance_by_me">Adiantamento meu (descontar)</option><option value="advance_by_person">Adiantamento da pessoa (somar ao que devo)</option></select></div>
            <div><label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Descrição</label><input required value={settlementDraft.desc} onChange={event => setSettlementDraft((previous: any) => ({ ...previous, desc: event.target.value }))} placeholder="Ex.: Spotify novembro, ajuda da casa" className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" /></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Valor (R$)</label><input required inputMode="decimal" value={settlementDraft.amount} onChange={event => setSettlementDraft((previous: any) => ({ ...previous, amount: formatCurrencyEntry(event.target.value, currencyMaskEnabled) }))} placeholder="0,00" className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" /></div><div><label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Data</label><input required type="date" value={settlementDraft.date} onChange={event => setSettlementDraft((previous: any) => ({ ...previous, date: event.target.value }))} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" /></div></div>
            {settlementError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700 dark:bg-red-900/30 dark:text-red-300">{settlementError}</p>}<div className="flex gap-2"><button type="button" onClick={() => setSettlementModalOpen(false)} className="flex-1 rounded-lg bg-gray-100 py-2 font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">Cancelar</button><button type="submit" disabled={isSavingSettlement} className="flex-1 rounded-lg bg-indigo-600 py-2 font-medium text-white disabled:opacity-50">{isSavingSettlement ? 'Salvando...' : 'Salvar ajuste'}</button></div>
          </form></div>, document.body
        )}

        {collectionPayment && createPortal(
          <div className="fixed inset-0 z-[9999] overflow-hidden bg-black/60 p-2 sm:p-4 dark:bg-black/80 animate-fadeIn">
            <div className="flex h-full items-start justify-center overflow-y-auto overscroll-contain sm:items-center" style={{ WebkitOverflowScrolling: 'touch' }}>
              <form onSubmit={handleConfirmCollectionPayment} role="dialog" aria-modal="true" className="my-auto max-h-full w-full max-w-sm space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-gray-700 dark:bg-gray-800">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-800 dark:text-gray-100">Registrar recebimento</h3>
                  <button type="button" onClick={() => setCollectionPayment(null)} className="px-2 py-1 font-bold text-gray-400">✕</button>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300">Recebido de {collectionPayment.name}: <strong>R$ {formatBRL(collectionPayment.items.reduce((sum: number, item: any) => sum + (parseFloat(item.amount) || 0), 0))}</strong></p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Conta onde o valor foi recebido</label>
                  <select required value={collectionPaymentAccountId} onChange={e => setCollectionPaymentAccountId(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                    <option value="">Selecione uma conta</option>
                    {bankAccounts.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Data do recebimento</label>
                  <input type="date" required value={collectionPaymentDate} onChange={e => setCollectionPaymentDate(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setCollectionPayment(null)} className="flex-1 rounded-lg bg-gray-100 py-2 font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">Cancelar</button>
                  <button type="submit" className="flex-1 rounded-lg bg-green-600 py-2 font-medium text-white">Confirmar recebimento</button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        {qrCodeModal && createPortal(
          <div className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[9999] overflow-hidden p-2 sm:p-4 animate-fadeIn">
            <div className="h-full overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
              <div role="dialog" aria-modal="true" className="bg-white dark:bg-gray-800 rounded-3xl p-6 w-full max-w-sm max-h-full my-auto overflow-y-auto overscroll-contain shadow-xl text-center border border-gray-100 dark:border-gray-700">
               <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-gray-800 dark:text-gray-100">Cobrar {qrCodeModal.name}</h3>
                  <button onClick={() => setQrCodeModal(null)} className="text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 font-bold px-2 py-1">✕</button>
               </div>
               <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mb-4">R$ {formatBRL(qrCodeModal.total)}</p>
               
               <div className="bg-gray-50 dark:bg-gray-100 p-4 rounded-xl flex justify-center mb-4 border border-gray-100 dark:border-gray-200">
                  <img 
                     src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrCodeModal.payload)}`} 
                     alt="QR Code Pix" 
                     className="w-48 h-48"
                  />
               </div>
               <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Chave: <b className="text-gray-800 dark:text-gray-200">{myPixKey}</b></p>
               
               <button 
                  onClick={() => {
                     navigator.clipboard.writeText(qrCodeModal.payload);
                     alert("Pix Copia e Cola copiado para a área de transferência!");
                  }} 
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors shadow-md"
               >
                  Copiar Pix Copia e Cola
               </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    );
  };

  const InvestmentsTab = () => {
    const [prices, setPrices] = useState<any>({});
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [lastSync, setLastSync] = useState('');
    const [filterBroker, setFilterBroker] = useState('Geral');
    const [portfolioManagerOpen, setPortfolioManagerOpen] = useState(false);
    const [portfolioManagerSection, setPortfolioManagerSection] = useState('portfolio');
    const [portfolioMetric, setPortfolioMetric] = useState('market');
    const [assetMetadata, setAssetMetadata] = useState<any>({});
    const [dividendStatus, setDividendStatus] = useState('');
    const [isRefreshingDividends, setIsRefreshingDividends] = useState(false);
    const [isSavingProceed, setIsSavingProceed] = useState(false);
    const [confirmProceed, setConfirmProceed] = useState<any>(null);
    const [confirmProceedAmount, setConfirmProceedAmount] = useState('');
    const [confirmProceedDate, setConfirmProceedDate] = useState('');
    const [confirmProceedAccount, setConfirmProceedAccount] = useState('');
    const [manualProceedOpen, setManualProceedOpen] = useState(false);
    const [manualProceedTicker, setManualProceedTicker] = useState('');
    const [manualProceedLabel, setManualProceedLabel] = useState('Rendimento');
    const [manualProceedAmount, setManualProceedAmount] = useState('');
    const [manualProceedDate, setManualProceedDate] = useState('');
    const [manualProceedAccount, setManualProceedAccount] = useState('');
    const [selectedProceedsMonth, setSelectedProceedsMonth] = useState(() => {
      const today = new Date();
      return String(today.getFullYear()) + '-' + String(today.getMonth() + 1).padStart(2, '0');
    });

    
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [sellingAsset, setSellingAsset] = useState<any>(null);
    const [editingAsset, setEditingAsset] = useState<any>(null);
    const [expandedTickers, setExpandedTickers] = useState<string[]>([]);

    const [isSavingAsset, setIsSavingAsset] = useState(false);
    const [assetError, setAssetError] = useState('');

    const [tickerInput, setTickerInput] = useState('');
    const [quantityInput, setQuantityInput] = useState('');
    const [displayUnitPrice, setDisplayUnitPrice] = useState('');
    const [brokerInput, setBrokerInput] = useState('');
    const [buyDateInput, setBuyDateInput] = useState(new Date().toISOString().substring(0, 10));

    const [sellQuantity, setSellQuantity] = useState('');
    const [displaySellUnitPrice, setDisplaySellUnitPrice] = useState('');
    const [displaySellFees, setDisplaySellFees] = useState('');
    const [sellDate, setSellDate] = useState(new Date().toISOString().substring(0, 10));

    useEffect(() => {
      if (isAddOpen || editingAsset || sellingAsset) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = 'auto';
      }
      return () => { document.body.style.overflow = 'auto'; };
    }, [isAddOpen, editingAsset, sellingAsset]);


    const bankAccountsForProceeds = cards.filter((card: any) => card.brand === 'Conta/Pix');
    const todayLocalString = () => {
      const today = new Date();
      return String(today.getFullYear()) + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    };
    const getProductTypeLabel = (ticker: string, savedType?: string, metadata: any = assetMetadata) => {
      const raw = String(metadata?.[ticker]?.assetType || '').toLowerCase();
      if (raw === 'fii' || raw.includes('fii')) return 'FII';
      if (raw === 'etf') return 'ETF';
      if (raw === 'unit') return 'Unit';
      if (raw === 'bdr') return 'BDR';
      if (raw === 'fi-infra') return 'FI-Infra';
      if (raw === 'fi-agro') return 'FIAGRO';
      if (raw === 'fip') return 'FIP';
      if (raw === 'fidc') return 'FIDC';
      if (raw === 'stock') return 'Ação';
      const saved = String(savedType || '').toLowerCase();
      if (saved.includes('fii')) return 'FII';
      if (saved.includes('etf')) return 'ETF';
      if (saved.includes('unit')) return 'Unit';
      if (saved.includes('bdr')) return 'BDR';
      if (saved.includes('infra')) return 'FI-Infra';
      if (saved.includes('fiagro')) return 'FIAGRO';
      if (saved.includes('ação') || saved.includes('acao') || saved.includes('stock')) return 'Ação';
      return 'Não classificado';
    };
    const getAssetClassLabel = (productType: string) => {
      if (['Ação', 'ETF', 'BDR', 'Unit'].includes(productType)) return 'Renda variável';
      if (['FII', 'FI-Infra', 'FIAGRO', 'FIP', 'FIDC'].includes(productType)) return 'Fundos';
      return 'Outros';
    };
    const buildBreakdown = (items: any[], labelFor: (item: any) => string, valueFor: (item: any) => number) => {
      const totals: any = {};
      items.forEach(item => {
        const label = labelFor(item) || 'Não classificado';
        totals[label] = (totals[label] || 0) + (Number(valueFor(item)) || 0);
      });
      return Object.keys(totals).map(label => ({ label, value: Number(totals[label]) }))
        .filter(item => item.value > 0)
        .sort((a, b) => b.value - a.value);
    };
    const portfolioMetricValue = (lot: any) => {
      if (portfolioMetric === 'quantity') return Number(lot.quantity) || 0;
      if (portfolioMetric === 'invested') return (Number(lot.quantity) || 0) * (Number(lot.unitPrice) || 0);
      return (Number(lot.quantity) || 0) * (Number(prices[lot.ticker]) || Number(lot.unitPrice) || 0);
    };
    const loadAssetMetadata = async (force = false) => {
      const symbols = Array.from(new Set(investments.map((item: any) => String(item.ticker || '').toUpperCase()).filter(Boolean))) as string[];
      if (!symbols.length) return {};
      const cacheKey = 'brapi_asset_info_' + symbols.slice().sort().join('_');
      let cached: any = {};
      try { cached = JSON.parse(localStorage.getItem(cacheKey) || '{}'); } catch { cached = {}; }
      if (!force && cached.timestamp && Date.now() - cached.timestamp < 24 * 60 * 60 * 1000) {
        setAssetMetadata(cached.assets || {});
        return cached.assets || {};
      }
      try {
        const result: any = {};
        for (let i = 0; i < symbols.length; i += 30) {
          const chunk = symbols.slice(i, i + 30);
          const response = await fetch('/api/asset-info?symbols=' + encodeURIComponent(chunk.join(',')));
          const data = await response.json();
          if (!response.ok) {
            if (response.status === 401) throw new Error('Token BRAPI_TOKEN inválido');
            if (response.status === 403) throw new Error('Plano da BrAPI sem acesso ao catálogo detalhado');
            if (response.status === 429) throw new Error('Limite de consultas BrAPI atingido');
            throw new Error('Não foi possível classificar alguns ativos');
          }
          Object.assign(result, data.assets || {});
        }
        setAssetMetadata(result);
        localStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), assets: result }));
        return result;
      } catch (error: any) {
        setDividendStatus(error.message || 'Não foi possível atualizar a classificação dos ativos.');
        return cached.assets || {};
      }
    };
    const refreshDividendCalendar = async (force = false) => {
      if (!user || !investments.length) {
        setDividendStatus('Cadastre ativos para consultar o calendário.');
        return false;
      }
      setIsRefreshingDividends(true);
      setDividendStatus('Consultando proventos de ações...');
      try {
        let metadata = assetMetadata;
        if (!Object.keys(metadata).length) metadata = await loadAssetMetadata(false);
        const eligibleTypes = ['Ação', 'Unit', 'BDR'];
        const symbols = Array.from(new Set(investments
          .filter((item: any) => eligibleTypes.includes(getProductTypeLabel(String(item.ticker || '').toUpperCase(), item.type, metadata)))
          .map((item: any) => String(item.ticker || '').toUpperCase())
          .filter(Boolean))) as string[];
        if (!symbols.length) {
          setDividendStatus('Não há ações, Units ou BDRs classificados para consulta automática. Proventos de FIIs podem ser cadastrados manualmente.');
          return false;
        }
        const today = todayLocalString();
        const end = new Date();
        end.setDate(end.getDate() + 365);
        const endDate = String(end.getFullYear()) + '-' + String(end.getMonth() + 1).padStart(2, '0') + '-' + String(end.getDate()).padStart(2, '0');
        const incoming: any[] = [];
        for (let i = 0; i < symbols.length; i += 10) {
          const chunk = symbols.slice(i, i + 10);
          const query = '/api/dividends?symbols=' + encodeURIComponent(chunk.join(',')) + '&startDate=' + today + '&endDate=' + endDate;
          const response = await fetch(query);
          const data = await response.json();
          if (!response.ok) {
            if (response.status === 401) throw new Error('Token BRAPI_TOKEN inválido.');
            if (response.status === 403) throw new Error('O plano atual da BrAPI não inclui dividendos de ações. A atualização do calendário automático requer um plano com esse endpoint. Proventos de FIIs podem ser registrados manualmente.');
            if (response.status === 429) throw new Error('Limite de consultas da BrAPI atingido. Tente novamente mais tarde.');
            if (response.status === 404) continue;
            throw new Error('Não foi possível consultar os proventos agora.');
          }
          incoming.push(...(Array.isArray(data.events) ? data.events : []));
        }
        const saves: Promise<any>[] = [];
        incoming.forEach((event: any) => {
          const ticker = String(event.ticker || '').toUpperCase();
          const eventKey = ticker + '_' + String(event.approvedOn || event.paymentDate || event.lastDatePrior || 'evento') + '_' + String(event.label || 'provento') + '_' + String(event.rate || 0);
          const eventId = eventKey.replace(/[^A-Za-z0-9_-]/g, '_');
          const existing = investmentProceeds.find((item: any) => item.id === eventId);
          if (existing?.status === 'received') return;
          const quantity = investments.filter((item: any) => String(item.ticker || '').toUpperCase() === ticker)
            .reduce((sum: number, item: any) => sum + (Number(item.quantity) || 0), 0);
          const entitlementDate = String(event.lastDatePrior || event.exDate || '');
          const canEstimateFromCurrentPosition = Boolean(entitlementDate && entitlementDate >= today);
          const estimatedAmount = canEstimateFromCurrentPosition ? (Number(event.rate) || 0) * quantity : 0;
          const eventRef = doc(db, 'users', user.uid, 'investmentProceeds', eventId);
          saves.push(setDoc(eventRef, {
            id: eventId,
            ticker,
            label: event.label || 'Provento',
            rate: Number(event.rate) || 0,
            quantitySnapshot: quantity,
            estimatedAmount,
            paymentDate: event.paymentDate || '',
            lastDatePrior: event.lastDatePrior || '',
            exDate: event.exDate || '',
            approvedOn: event.approvedOn || '',
            relatedTo: event.relatedTo || '',
            verified: event.verified === true,
            paymentDateIsDeadline: event.paymentDateIsDeadline === true,
            remarks: event.remarks || '',
            source: 'brapi',
            status: 'pending',
            updatedAt: new Date().toISOString()
          }, { merge: true }));
        });
        await Promise.all(saves);
        setDividendStatus(incoming.length
          ? 'Calendário atualizado. Os valores são estimativas; confirme o valor efetivamente recebido antes de lançar a receita.'
          : 'Nenhum pagamento de ações encontrado para os próximos 12 meses. Proventos de FIIs podem ser cadastrados manualmente.');
        return true;
      } catch (error: any) {
        setDividendStatus(error.message || 'Erro ao consultar o calendário de proventos.');
        return false;
      } finally {
        setIsRefreshingDividends(false);
      }
    };
    useEffect(() => {
      if (!portfolioManagerOpen || portfolioManagerSection !== 'proceeds' || !investments.length || isRefreshingDividends) return;
      const cacheKey = 'brapi_dividend_sync_' + investments.map((item: any) => String(item.ticker || '').toUpperCase()).sort().join('_');
      const lastSync = Number(localStorage.getItem(cacheKey) || 0);
      if (lastSync && Date.now() - lastSync < 6 * 60 * 60 * 1000) return;
      refreshDividendCalendar(false).then(success => {
        if (success) localStorage.setItem(cacheKey, String(Date.now()));
      });
    }, [portfolioManagerOpen, portfolioManagerSection, investments.length]);
    const startConfirmProceed = (proceed: any) => {
      const defaultAccount = cards.find((card: any) => card.brand === 'Conta/Pix' && card.isDefaultAccount) || bankAccountsForProceeds[0];
      setConfirmProceed(proceed);
      setConfirmProceedAmount(formatCurrencyValueForEntry(Number(proceed.estimatedAmount) || 0, currencyMaskEnabled));
      setConfirmProceedDate(proceed.paymentDate || todayLocalString());
      setConfirmProceedAccount(defaultAccount?.id || '');
    };
    const handleConfirmInvestmentProceed = async (e: any) => {
      e.preventDefault();
      if (!user || !confirmProceed || !confirmProceedAccount || !confirmProceedDate) return;
      const actualAmount = parseCurrencyToNumber(confirmProceedAmount, currencyMaskEnabled);
      const account = bankAccountsForProceeds.find((item: any) => item.id === confirmProceedAccount);
      if (!account || actualAmount <= 0) return;
      setIsSavingProceed(true);
      try {
        const transactionRef = doc(db, 'users', user.uid, 'transactions', 'investment-proceed-' + confirmProceed.id);
        const proceedRef = doc(db, 'users', user.uid, 'investmentProceeds', confirmProceed.id);
        const batch = writeBatch(db);
        const description = 'Provento ' + confirmProceed.ticker + ' - ' + confirmProceed.label;
        batch.set(transactionRef, {
          type: 'income',
          desc: description,
          category: 'Investimentos',
          observation: 'Provento confirmado pelo usuário no Gerenciar Carteira.',
          totalAmount: actualAmount,
          myAmount: actualAmount,
          purchaseDate: confirmProceedDate,
          date: confirmProceedDate,
          method: 'Conta / Pix',
          methodId: 'pix',
          splits: [],
          groupId: 'investment-proceed-' + confirmProceed.id,
          status: 'paid',
          settlementAccountId: account.id,
          isInvestmentIncome: true,
          investmentIncomeId: confirmProceed.id,
          createdAt: new Date().toISOString()
        });
        batch.update(proceedRef, {
          status: 'received',
          amountReceived: actualAmount,
          receivedDate: confirmProceedDate,
          receivedAccountId: account.id,
          transactionId: transactionRef.id,
          confirmedAt: new Date().toISOString()
        });
        await batch.commit();
        setConfirmProceed(null);
      } catch (error) {
        console.error('Erro ao confirmar provento', error);
        setDividendStatus('Não foi possível efetivar o provento. Tente novamente.');
      } finally {
        setIsSavingProceed(false);
      }
    };
    const handleSaveManualProceed = async (e: any) => {
      e.preventDefault();
      if (!user || !manualProceedAccount || !manualProceedDate) return;
      const ticker = manualProceedTicker.trim().toUpperCase();
      const amount = parseCurrencyToNumber(manualProceedAmount, currencyMaskEnabled);
      const tickerPattern = /^[A-Z0-9]{4}[0-9]{1,2}F?$/;
      const account = bankAccountsForProceeds.find((item: any) => item.id === manualProceedAccount);
      if (!tickerPattern.test(ticker) || amount <= 0 || !account) {
        setDividendStatus('Informe um ticker válido, valor recebido e conta bancária.');
        return;
      }
      setIsSavingProceed(true);
      try {
        const proceedRef = doc(collection(db, 'users', user.uid, 'investmentProceeds'));
        const transactionRef = doc(collection(db, 'users', user.uid, 'transactions'));
        const batch = writeBatch(db);
        const description = 'Provento ' + ticker + ' - ' + manualProceedLabel;
        batch.set(proceedRef, {
          id: proceedRef.id,
          ticker,
          label: manualProceedLabel,
          source: 'manual',
          status: 'received',
          paymentDate: manualProceedDate,
          receivedDate: manualProceedDate,
          amountReceived: amount,
          receivedAccountId: account.id,
          transactionId: transactionRef.id,
          createdAt: new Date().toISOString(),
          confirmedAt: new Date().toISOString()
        });
        batch.set(transactionRef, {
          type: 'income',
          desc: description,
          category: 'Investimentos',
          observation: 'Recebimento de provento cadastrado manualmente.',
          totalAmount: amount,
          myAmount: amount,
          purchaseDate: manualProceedDate,
          date: manualProceedDate,
          method: 'Conta / Pix',
          methodId: 'pix',
          splits: [],
          groupId: 'investment-proceed-' + proceedRef.id,
          status: 'paid',
          settlementAccountId: account.id,
          isInvestmentIncome: true,
          investmentIncomeId: proceedRef.id,
          createdAt: new Date().toISOString()
        });
        await batch.commit();
        setManualProceedOpen(false);
        setManualProceedTicker('');
        setManualProceedAmount('');
        setManualProceedLabel('Rendimento');
        setDividendStatus('Provento cadastrado e incluído nas receitas da conta selecionada.');
      } catch (error) {
        console.error('Erro ao cadastrar provento', error);
        setDividendStatus('Não foi possível cadastrar o provento.');
      } finally {
        setIsSavingProceed(false);
      }
    };

    const investmentsToRender = filterBroker === 'Geral' ? investments : investments.filter(inv => inv.broker === filterBroker);

    const groupedInvestments = Object.values(investmentsToRender.reduce((acc: any, inv: any) => {
      if (!acc[inv.ticker]) {
        acc[inv.ticker] = {
          ticker: inv.ticker, type: inv.type, companyName: inv.companyName || inv.ticker,
          totalQuantity: 0, totalInvested: 0, lots: []
        };
      }
      acc[inv.ticker].totalQuantity += inv.quantity;
      acc[inv.ticker].totalInvested += (inv.quantity * inv.unitPrice);
      acc[inv.ticker].lots.push(inv);
      return acc;
    }, {})).map((g: any) => {
      g.averagePM = g.totalQuantity > 0 ? (g.totalInvested / g.totalQuantity) : 0;
      g.productType = getProductTypeLabel(g.ticker, g.type);
      g.assetClass = getAssetClassLabel(g.productType);
      g.sector = assetMetadata?.[g.ticker]?.sector || '';
      g.type = g.productType;
      g.lots.sort((a: any, b: any) => parseLocalDate(b.buyDate).getTime() - parseLocalDate(a.buyDate).getTime());
      return g;
    }).sort((a: any, b: any) =>
      String(a.companyName || a.ticker).localeCompare(String(b.companyName || b.ticker), 'pt-BR', { sensitivity: 'base' })
    );

    const CACHE_TTL = 15 * 60 * 1000;

    const refreshQuotes = async (force = false) => {
      if (investments.length === 0) return;

      const tickerList = Array.from(new Set(investments.map((i: any) => String(i.ticker || '').toUpperCase()))).filter(Boolean);
      const cacheKey = `brapi_quotes_${tickerList.slice().sort().join('_')}`;
      let cached: any = {};
      try { cached = JSON.parse(localStorage.getItem(cacheKey) || '{}'); } catch { cached = {}; }
      const now = Date.now();

      if (!force && cached.timestamp && now - cached.timestamp < CACHE_TTL) {
        setPrices(cached.prices || {});
        setLastSync((cached.lastSync || '') + ' (Cache)');
        return;
      }

      setIsRefreshing(true);
      setLastSync('Atualizando...');
      try {
        const res = await fetch(`/api/quotes?symbols=${encodeURIComponent(tickerList.join(','))}`);
        const data = await res.json();
        if (!res.ok) {
          if (data.code === 'MISSING_API_TOKEN') throw new Error('missing_api_token');
          if (res.status === 401) throw new Error('invalid_api_token');
          if (res.status === 404) throw new Error('no_quotes');
          if (res.status === 429) {
            const retryAfter = res.headers.get('Retry-After') || data.retryAfter;
            throw new Error(retryAfter ? `rate_limit:${retryAfter}` : 'rate_limit');
          }
          throw new Error('api_error');
        }

        const map = data.prices || {};
        if (Object.keys(map).length === 0) throw new Error('no_quotes');
        setPrices(map);
        const syncTime = `${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
        setLastSync(data.unavailable?.length ? `${syncTime} (sem cotação: ${data.unavailable.join(', ')})` : syncTime);
        localStorage.setItem(cacheKey, JSON.stringify({ timestamp: now, prices: map, lastSync: syncTime }));
      } catch (err: any) {
        console.error('Quote fetch error:', err);
        if (cached.prices && Object.keys(cached.prices).length) {
          setPrices(cached.prices);
          setLastSync((cached.lastSync || '') + (err.message === 'missing_api_token' ? ' (configure BRAPI_TOKEN)' : String(err.message).startsWith('rate_limit') ? ` (limite da API; tente novamente em ${err.message.split(':')[1] || 'alguns minutos'})` : err.message === 'invalid_api_token' ? ' (token brapi inválido)' : ' (offline)'));
        } else {
          setLastSync(err.message === 'missing_api_token' ? 'Configure BRAPI_TOKEN na Vercel' : String(err.message).startsWith('rate_limit') ? `Limite de consultas da API; tente novamente em ${err.message.split(':')[1] || 'alguns minutos'}` : err.message === 'invalid_api_token' ? 'Token BRAPI_TOKEN inválido' : 'Sem cotações disponíveis');
        }
      } finally {
        setIsRefreshing(false);
      }
    };

    useEffect(() => {
      if (groupedInvestments.length > 0 && Object.keys(prices).length === 0 && !isRefreshing) {
        refreshQuotes();
      }
    }, [investments.length]);

    const handleSaveAsset = async (e: any) => {
      e.preventDefault();
      if (!user) return;
      setAssetError('');
      setIsSavingAsset(true);

      const tickerClean = tickerInput.trim().toUpperCase();
      const qty = parseFloat(quantityInput);
      const price = parseCurrencyToNumber(displayUnitPrice, currencyMaskEnabled);

      if (!tickerClean || qty <= 0 || price <= 0) {
         setAssetError('Preencha todos os campos corretamente.');
         setIsSavingAsset(false); return;
      }

      const tickerRegex = /^[A-Z0-9]{4}[0-9]{1,2}F?$/i;
      if (!tickerRegex.test(tickerClean)) {
          setAssetError('Código inválido. Digite um ticker oficial (ex: VALE3, MXRF11).');
          setIsSavingAsset(false); return;
      }

      try {
        const newAsset = {
          ticker: tickerClean,
          type: tickerClean.endsWith('11') ? 'FII' : 'Ação',
          quantity: qty,
          unitPrice: price,
          broker: brokerInput.trim() || 'Principal',
          buyDate: buyDateInput,
          createdAt: new Date().toISOString()
        };

        await addDoc(collection(db, 'users', user.uid, 'investments'), newAsset);
        setTickerInput(''); setQuantityInput(''); setDisplayUnitPrice(''); setBrokerInput(''); setIsAddOpen(false); setAssetError('');
        refreshQuotes(true);
      } catch (err) { 
        console.error(err); setAssetError('Erro ao salvar o ativo.');
      } finally { setIsSavingAsset(false); }
    };

    const handleDeleteAsset = async (id: string) => {
      if (window.confirm("Deseja excluir esta compra específica?")) {
        try { await deleteDoc(doc(db, 'users', user.uid, 'investments', id)); } 
        catch (err) { console.error(err); }
      }
    };

    const openEditAsset = (lot: any) => {
      setEditingAsset(lot);
      setTickerInput(lot.ticker);
      setQuantityInput(lot.quantity.toString());
      setDisplayUnitPrice(formatCurrencyValueForEntry(lot.unitPrice, currencyMaskEnabled));
      setBrokerInput(lot.broker || '');
      setBuyDateInput(lot.buyDate || '');
    };

    const handleSaveEditAsset = async (e: any) => {
      e.preventDefault();
      if (!user || !editingAsset) return;
      setIsSavingAsset(true);
      try {
        const price = parseCurrencyToNumber(displayUnitPrice, currencyMaskEnabled);
        await updateDoc(doc(db, 'users', user.uid, 'investments', editingAsset.id), {
          ticker: tickerInput.toUpperCase(),
          quantity: parseFloat(quantityInput),
          unitPrice: price,
          broker: brokerInput,
          buyDate: buyDateInput
        });
        setEditingAsset(null); setTickerInput(''); setQuantityInput(''); setDisplayUnitPrice(''); setBrokerInput('');
      } catch (err) { console.error(err); } 
      finally { setIsSavingAsset(false); }
    };

    const handleConfirmSale = async (e: any) => {
      e.preventDefault();
      if (!user || !sellingAsset) return;

      const qtyToSell = parseFloat(sellQuantity);
      const price = parseCurrencyToNumber(displaySellUnitPrice, currencyMaskEnabled);
      const fees = parseCurrencyToNumber(displaySellFees, currencyMaskEnabled);

      if (qtyToSell <= 0 || qtyToSell > sellingAsset.totalQuantity || price <= 0) return;

      const totalSaleGross = qtyToSell * price;
      const totalCostBasis = qtyToSell * sellingAsset.averagePM;
      const netProfit = (totalSaleGross - totalCostBasis) - fees;
      
      const isDayTrade = sellingAsset.lots.some((lot: any) => lot.buyDate === sellDate);
      
      let taxPayable = 0;
      let taxRule = '';

      if (netProfit > 0) {
        if (isDayTrade) {
          taxPayable = netProfit * 0.20;
          taxRule = 'Day Trade (20% s/ lucro, sem isenção)';
        } else if (sellingAsset.type === 'FII') {
          taxPayable = netProfit * 0.20;
          taxRule = 'FII Swing Trade (20% s/ lucro)';
        } else {
          if (totalSaleGross <= 20000) {
            taxPayable = 0;
            taxRule = 'Ações Swing Trade (Isento: vendas ≤ R$ 20k/mês)';
          } else {
            taxPayable = netProfit * 0.15;
            taxRule = 'Ações Swing Trade (15% s/ lucro)';
          }
        }
      }

      const saleRecord = {
        ticker: sellingAsset.ticker, type: sellingAsset.type, broker: 'Múltiplas/Calculado',
        buyDate: 'Preço Médio Global', saleDate: sellDate, quantitySold: qtyToSell, unitSalePrice: price,
        unitCostBasis: sellingAsset.averagePM, totalSaleAmount: totalSaleGross, fees,
        netProfit, isDayTrade, taxPayable, taxRule, createdAt: new Date().toISOString()
      };

      try {
        let remainingToSell = qtyToSell;
        const promises = [];

        for (const lot of sellingAsset.lots) {
            if (remainingToSell <= 0) break;
            
            if (remainingToSell >= lot.quantity) {
                promises.push(deleteDoc(doc(db, 'users', user.uid, 'investments', lot.id)));
                remainingToSell -= lot.quantity;
            } else {
                promises.push(updateDoc(doc(db, 'users', user.uid, 'investments', lot.id), {
                    quantity: lot.quantity - remainingToSell
                }));
                remainingToSell = 0;
            }
        }
        promises.push(addDoc(collection(db, 'users', user.uid, 'salesHistory'), saleRecord));
        
        await Promise.all(promises);

        setSellingAsset(null); setSellQuantity(''); setDisplaySellUnitPrice(''); setDisplaySellFees('');
      } catch (err) { console.error(err); }
    };

    const toggleExpandTicker = (ticker: string) => {
      setExpandedTickers(prev => prev.includes(ticker) ? prev.filter(t => t !== ticker) : [...prev, ticker]);
    };

    const brokerCards = ['Geral', ...Array.from(new Set(investments.map((i: any) => i.broker))).filter(Boolean).sort()].map(brokerName => {
      const invs = brokerName === 'Geral' ? investments : investments.filter((i:any) => i.broker === brokerName);
      let totalInv = 0;
      let totalMkt = 0;
      invs.forEach((inv: any) => {
          totalInv += inv.quantity * inv.unitPrice;
          const cp = prices[inv.ticker] || inv.unitPrice;
          totalMkt += inv.quantity * cp;
      });
      return {
         name: brokerName as string,
         invested: totalInv,
         market: totalMkt,
         profit: totalMkt - totalInv
      };
    });


    const portfolioBreakdowns = {
      broker: buildBreakdown(investments, (lot: any) => lot.broker || 'Principal', portfolioMetricValue),
      product: buildBreakdown(investments, (lot: any) => getProductTypeLabel(String(lot.ticker || '').toUpperCase(), lot.type), portfolioMetricValue),
      assetClass: buildBreakdown(investments, (lot: any) => getAssetClassLabel(getProductTypeLabel(String(lot.ticker || '').toUpperCase(), lot.type)), portfolioMetricValue),
      ticker: buildBreakdown(investments, (lot: any) => String(lot.ticker || '').toUpperCase(), portfolioMetricValue)
    };
    const confirmedProceeds = investmentProceeds.filter((item: any) => item.status === 'received');
    const proceedsByTicker = buildBreakdown(confirmedProceeds, (item: any) => item.ticker || 'Manual', (item: any) => Number(item.amountReceived) || 0);
    const sixMonthKeys = Array.from({ length: 6 }, (_, index) => {
      const month = new Date();
      month.setDate(1);
      month.setMonth(month.getMonth() - 5 + index);
      return String(month.getFullYear()) + '-' + String(month.getMonth() + 1).padStart(2, '0');
    });
    const monthlyProceeds = sixMonthKeys.map(key => ({
      key,
      label: new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
      amount: confirmedProceeds.filter((item: any) => String(item.receivedDate || '').startsWith(key))
        .reduce((sum: number, item: any) => sum + (Number(item.amountReceived) || 0), 0)
    }));
    const maxMonthlyProceed = Math.max(0, ...monthlyProceeds.map(item => item.amount));
    const proceedsForSelectedMonth = investmentProceeds
      .filter((item: any) => String(item.paymentDate || item.receivedDate || '').startsWith(selectedProceedsMonth))
      .sort((a: any, b: any) => String(a.paymentDate || a.receivedDate || '').localeCompare(String(b.paymentDate || b.receivedDate || '')));
    const renderBreakdownChart = (title: string, items: any[]) => {
      const colors = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#f97316', '#64748b'];
      const total = items.reduce((sum: number, item: any) => sum + (Number(item.value) || 0), 0);
      let offset = 0;
      const circumference = 2 * Math.PI * 38;
      const segments = items.map((item: any, index: number) => {
        const length = total > 0 ? (Number(item.value) / total) * circumference : 0;
        const segment = <circle key={item.label} cx="50" cy="50" r="38" fill="transparent" stroke={colors[index % colors.length]} strokeWidth="15" strokeDasharray={length + ' ' + (circumference - length)} strokeDashoffset={-offset} />;
        offset += length;
        return segment;
      });
      return (
        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
          <h4 className="mb-3 text-sm font-bold text-gray-800 dark:text-gray-100">{title}</h4>
          {!items.length ? <p className="text-xs text-gray-500 dark:text-gray-400">Sem dados para exibir.</p> : (
            <div className="flex items-center gap-3">
              <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0 -rotate-90">
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="currentColor" className="text-gray-100 dark:text-gray-700" strokeWidth="15" />
                {segments}
              </svg>
              <div className="max-h-32 min-w-0 flex-1 space-y-1 overflow-y-auto">
                {items.map((item: any, index: number) => (
                  <div key={item.label} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex min-w-0 items-center gap-1.5 text-gray-600 dark:text-gray-300"><i className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} /> <span className="truncate">{item.label}</span></span>
                    <span className="shrink-0 font-semibold text-gray-800 dark:text-gray-100">{portfolioMetric === 'quantity' ? formatBRL(item.value) : 'R$ ' + formatBRL(item.value)} <span className="font-normal text-gray-400">({total ? formatBRL(item.value / total * 100) : '0'}%)</span></span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="p-4 space-y-4 pb-28 animate-fadeIn">
        
        {/* Painel Horizontal Deslizante de Corretoras */}
        <div>
          <div className="flex gap-3 overflow-x-auto pb-4 snap-x snap-mandatory cursor-grab active:cursor-grabbing select-none" style={{ msOverflowStyle: 'auto', scrollbarWidth: 'thin', touchAction: 'pan-x' }}>
            {brokerCards.map(c => (
              <div 
                key={c.name} 
                onClick={() => setFilterBroker(c.name)} 
                className={`min-w-[260px] flex-shrink-0 p-5 rounded-3xl snap-start cursor-pointer transition-all duration-300 ease-in-out ${filterBroker === c.name ? 'bg-gradient-to-br from-blue-900 to-indigo-900 dark:from-blue-800 dark:to-indigo-900 text-white shadow-xl scale-100' : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 scale-95 opacity-70 hover:opacity-100'}`}
              >
                <span className={`text-xs font-bold uppercase tracking-wider ${filterBroker === c.name ? 'text-blue-200' : 'text-gray-400 dark:text-gray-500'}`}>
                  {c.name === 'Geral' ? 'Patrimônio B3' : `Corretora: ${c.name}`}
                </span>
                <p className="text-3xl font-extrabold mt-1">R$ {formatBRL(c.market)}</p>
                <div className="flex justify-between items-end mt-4 pt-3 border-t border-current/10">
                  <div>
                    <span className={`text-[10px] ${filterBroker === c.name ? 'text-blue-300' : 'text-gray-400 dark:text-gray-500'}`}>Total Investido</span>
                    <p className="font-semibold text-xs">R$ {formatBRL(c.invested)}</p>
                  </div>
                  <div className="text-right">
                    <span className={`text-[10px] ${filterBroker === c.name ? 'text-blue-300' : 'text-gray-400 dark:text-gray-500'}`}>Lucro / Prejuízo</span>
                    <p className={`font-bold text-xs ${c.profit >= 0 ? (filterBroker === c.name ? 'text-emerald-400' : 'text-emerald-600 dark:text-emerald-400') : (filterBroker === c.name ? 'text-red-400' : 'text-red-600 dark:text-red-400')}`}>
                      {c.profit >= 0 ? '+' : ''}R$ {formatBRL(c.profit)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-gray-400 dark:text-gray-500 text-right flex items-center justify-end gap-1 mt-1">
            Última atualização: {lastSync} 
            <button onClick={() => refreshQuotes(true)} className={`p-1.5 bg-gray-100 dark:bg-gray-800 rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 ${isRefreshing ? 'animate-spin text-blue-600 dark:text-blue-400' : ''}`}><Icons.Refresh size={16}/></button>
          </p>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2">
          <h3 className="font-bold text-gray-800 dark:text-gray-100 text-base">Ativos em Carteira</h3>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { setPortfolioManagerSection('portfolio'); setPortfolioManagerOpen(true); loadAssetMetadata(false); }} className="bg-indigo-100 hover:bg-indigo-200 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 dark:hover:bg-indigo-900/70 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors">
              Gerenciar Carteira
            </button>
            <button onClick={() => { setTickerInput(''); setQuantityInput(''); setDisplayUnitPrice(''); setBrokerInput(filterBroker !== 'Geral' ? filterBroker : ''); setIsAddOpen(true); }} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors">
              <Icons.Plus size={16}/> Novo Ativo
            </button>
          </div>
        </div>

        {groupedInvestments.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl border border-gray-200 dark:border-gray-700 text-center text-gray-400 dark:text-gray-500 text-sm">Nenhum ativo cadastrado.</div>
        ) : (
          <div className="space-y-3">
            {groupedInvestments.map((group: any) => {
              const currentPrice = prices[group.ticker] || group.averagePM;
              const currentVal = group.totalQuantity * currentPrice;
              const profitVal = currentVal - group.totalInvested;
              const profitPct = group.averagePM > 0 ? ((currentPrice - group.averagePM) / group.averagePM) * 100 : 0;
              const isExpanded = expandedTickers.includes(group.ticker);

              return (
                <div key={group.ticker} className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm space-y-2 relative transition-all">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 dark:text-gray-100 text-base">{group.ticker}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">{group.type}</span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Total: <b className="text-gray-800 dark:text-gray-200">{group.totalQuantity} cotas</b></p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">PM Global: <b className="text-gray-800 dark:text-gray-200">R$ {formatBRL(group.averagePM)}</b></p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-900 dark:text-gray-100">R$ {formatBRL(currentVal)}</p>
                      <p className={`text-xs font-bold ${profitVal >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                        {profitVal >= 0 ? '+' : ''}{formatBRL(profitPct)}% (R$ {formatBRL(profitVal)})
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center border-t border-gray-50 dark:border-gray-700 pt-3 mt-2 text-xs">
                    <span className="text-gray-500 dark:text-gray-400">Atual: <b className="text-gray-800 dark:text-gray-200 text-sm">R$ {formatBRL(currentPrice)}</b></span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => toggleExpandTicker(group.ticker)} className="text-gray-500 dark:text-gray-400 font-medium px-2 py-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg flex items-center gap-1 transition-colors">
                        Compras {isExpanded ? <Icons.ChevronUp size={16} /> : <Icons.ChevronDown size={16} />}
                      </button>
                      <button onClick={() => setSellingAsset(group)} className="text-blue-600 dark:text-blue-400 font-bold px-4 py-1.5 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors">Vender</button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/30 -mx-4 px-4 pb-2 rounded-b-2xl space-y-2">
                      <h4 className="text-[10px] font-bold text-gray-400 dark:text-gray-500 mb-2 uppercase tracking-wide">Histórico de Compras ({group.lots.length})</h4>
                      {group.lots.map((lot: any) => {
                        const lotCurrentValue = lot.quantity * currentPrice;
                        const lotProfit = (currentPrice - lot.unitPrice) * lot.quantity;
                        const lotProfitPct = lot.unitPrice > 0 ? ((currentPrice - lot.unitPrice) / lot.unitPrice) * 100 : 0;

                        return (
                          <div key={lot.id} className="flex flex-wrap justify-between items-center gap-2 bg-white dark:bg-gray-800 p-2.5 rounded-lg border border-gray-100 dark:border-gray-700 text-xs shadow-sm">
                            <div className="min-w-0">
                              <p className="font-bold text-gray-700 dark:text-gray-200">{lot.quantity} cotas <span className="text-gray-400 dark:text-gray-500 font-normal ml-1">({lot.broker})</span></p>
                              <p className="text-gray-500 dark:text-gray-400">{formatLocalDate(lot.buyDate)} • PM: R$ {formatBRL(lot.unitPrice)}</p>
                            </div>
                            <div className="ml-auto flex items-center gap-2">
                              <div className="shrink-0 text-right" title="Valor atual e variação desde o preço de compra">
                                <p className="font-bold text-gray-900 dark:text-gray-100">R$ {formatBRL(lotCurrentValue)}</p>
                                <p className={`text-[10px] font-bold ${lotProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                  {lotProfitPct >= 0 ? '+' : ''}{formatBRL(lotProfitPct)}% (R$ {lotProfit >= 0 ? '+' : ''}{formatBRL(lotProfit)})
                                </p>
                              </div>
                              <div className="flex shrink-0 gap-1">
                                <button onClick={() => openEditAsset(lot)} className="p-1.5 text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-md transition-colors"><Icons.Edit size={16} /></button>
                                <button onClick={() => handleDeleteAsset(lot.id)} className="p-1.5 text-red-400 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors"><Icons.Trash size={16}/></button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {salesHistory.length > 0 && (
          <div className="mt-6 space-y-2">
            <h4 className="font-bold text-gray-800 dark:text-gray-100 text-sm">Histórico de Vendas & IR</h4>
            {salesHistory.map((s: any) => (
              <div key={s.id} className="bg-white dark:bg-gray-800 p-3.5 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm text-xs space-y-1">
                <div className="flex justify-between items-center font-bold">
                  <span className="text-gray-800 dark:text-gray-200">{s.ticker} ({s.quantitySold} cotas)</span>
                  <span className={s.netProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>Resultado: R$ {formatBRL(s.netProfit)}</span>
                </div>
                <div className="flex justify-between text-gray-400 dark:text-gray-500">
                  <span>Venda em {formatLocalDate(s.saleDate)}</span>
                  <span className="font-semibold text-gray-700 dark:text-gray-300">
                    {s.taxPayable > 0 ? `DARF a Pagar: R$ ${formatBRL(s.taxPayable)}` : 'Isento de IR'}
                  </span>
                </div>
                <p className="text-[10px] text-gray-400 dark:text-gray-500 italic">{s.taxRule}</p>
              </div>
            ))}
          </div>
        )}


        {portfolioManagerOpen && createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/60 p-2 dark:bg-black/80 sm:p-4">
            <div role="dialog" aria-modal="true" className="my-auto max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-gray-200 bg-gray-50 p-4 shadow-2xl dark:border-gray-700 dark:bg-gray-900 sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Gerenciar Carteira</h3>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Classificação, composição e proventos dos ativos cadastrados.</p>
                </div>
                <button type="button" onClick={() => setPortfolioManagerOpen(false)} aria-label="Fechar Gerenciar Carteira" className="rounded-lg px-3 py-1 text-xl font-bold text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700">×</button>
              </div>
              <div className="mb-5 flex gap-2 border-b border-gray-200 dark:border-gray-700">
                <button type="button" onClick={() => setPortfolioManagerSection('portfolio')} className={'border-b-2 px-3 py-2 text-sm font-semibold ' + (portfolioManagerSection === 'portfolio' ? 'border-blue-600 text-blue-600 dark:text-blue-400' : 'border-transparent text-gray-500 dark:text-gray-400')}>Composição da carteira</button>
                <button type="button" onClick={() => setPortfolioManagerSection('proceeds')} className={'border-b-2 px-3 py-2 text-sm font-semibold ' + (portfolioManagerSection === 'proceeds' ? 'border-blue-600 text-blue-600 dark:text-blue-400' : 'border-transparent text-gray-500 dark:text-gray-400')}>Calendário de Proventos</button>
              </div>

              {portfolioManagerSection === 'portfolio' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-gray-800 dark:text-gray-100">Composição atual</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">A classificação vem do catálogo da BrAPI quando disponível; dados não reconhecidos ficam como “Não classificado”.</p>
                    </div>
                    <div className="flex flex-wrap gap-1 rounded-xl bg-gray-200 p-1 dark:bg-gray-800">
                      <button type="button" onClick={() => setPortfolioMetric('market')} className={'rounded-lg px-2.5 py-1.5 text-xs font-semibold ' + (portfolioMetric === 'market' ? 'bg-white text-blue-700 shadow dark:bg-gray-700 dark:text-blue-300' : 'text-gray-600 dark:text-gray-300')}>Valor atual</button>
                      <button type="button" onClick={() => setPortfolioMetric('invested')} className={'rounded-lg px-2.5 py-1.5 text-xs font-semibold ' + (portfolioMetric === 'invested' ? 'bg-white text-blue-700 shadow dark:bg-gray-700 dark:text-blue-300' : 'text-gray-600 dark:text-gray-300')}>Valor investido</button>
                      <button type="button" onClick={() => setPortfolioMetric('quantity')} className={'rounded-lg px-2.5 py-1.5 text-xs font-semibold ' + (portfolioMetric === 'quantity' ? 'bg-white text-blue-700 shadow dark:bg-gray-700 dark:text-blue-300' : 'text-gray-600 dark:text-gray-300')}>Quantidade</button>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {renderBreakdownChart('Ativos por corretora', portfolioBreakdowns.broker)}
                    {renderBreakdownChart('Ativos por tipo de produto', portfolioBreakdowns.product)}
                    {renderBreakdownChart('Ativos por classe', portfolioBreakdowns.assetClass)}
                    {renderBreakdownChart('Composição por ativo', portfolioBreakdowns.ticker)}
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">O valor atual usa a cotação disponível; quando não há cotação, usa o preço médio cadastrado. Corretora e quantidade vêm dos registros de compra.</p>
                </div>
              )}

              {portfolioManagerSection === 'proceeds' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-gray-800 dark:text-gray-100">Proventos</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Previsões não alteram o saldo. Uma receita só é criada quando você confirma o recebimento.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => refreshDividendCalendar(true)} disabled={isRefreshingDividends} className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                        {isRefreshingDividends ? 'Atualizando...' : 'Atualizar calendário'}
                      </button>
                      <button type="button" onClick={() => {
                        const defaultAccount = cards.find((card: any) => card.brand === 'Conta/Pix' && card.isDefaultAccount) || bankAccountsForProceeds[0];
                        setManualProceedTicker('');
                        setManualProceedLabel('Rendimento');
                        setManualProceedAmount('');
                        setManualProceedDate(todayLocalString());
                        setManualProceedAccount(defaultAccount?.id || '');
                        setManualProceedOpen(true);
                      }} className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                        Registrar recebimento manual
                      </button>
                    </div>
                  </div>
                  {dividendStatus && <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-900/30 dark:text-blue-200">{dividendStatus}</div>}
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
                      <h5 className="mb-3 text-sm font-bold text-gray-800 dark:text-gray-100">Proventos confirmados • últimos 6 meses</h5>
                      {monthlyProceeds.every(item => item.amount === 0) ? <p className="text-xs text-gray-500 dark:text-gray-400">Ainda não há proventos confirmados neste período.</p> : (
                        <div className="flex h-44 items-end justify-around gap-2">
                          {monthlyProceeds.map(item => {
                            const height = maxMonthlyProceed > 0 ? Math.max(item.amount > 0 ? 8 : 0, item.amount / maxMonthlyProceed * 132) : 0;
                            return (
                              <div key={item.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                                <span className="text-[9px] text-gray-500 dark:text-gray-400">{item.amount > 0 ? 'R$ ' + formatBRL(item.amount) : ''}</span>
                                <div className="w-full max-w-10 rounded-t-md bg-blue-500" style={{ height: height + 'px' }} />
                                <span className="text-[10px] uppercase text-gray-500 dark:text-gray-400">{item.label}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    {renderBreakdownChart('Proventos recebidos por ativo', proceedsByTicker)}
                  </div>
                  <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h5 className="text-sm font-bold text-gray-800 dark:text-gray-100">Calendário de Proventos</h5>
                      <div className="flex items-center gap-3">
                        <button type="button" onClick={() => {
                          const parts = selectedProceedsMonth.split('-').map(Number);
                          const month = new Date(parts[0], parts[1] - 2, 1);
                          setSelectedProceedsMonth(String(month.getFullYear()) + '-' + String(month.getMonth() + 1).padStart(2, '0'));
                        }} className="rounded-lg px-2 py-1 text-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">‹</button>
                        <span className="min-w-28 text-center text-xs font-semibold uppercase text-gray-700 dark:text-gray-200">{new Date(Number(selectedProceedsMonth.slice(0, 4)), Number(selectedProceedsMonth.slice(5, 7)) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span>
                        <button type="button" onClick={() => {
                          const parts = selectedProceedsMonth.split('-').map(Number);
                          const month = new Date(parts[0], parts[1], 1);
                          setSelectedProceedsMonth(String(month.getFullYear()) + '-' + String(month.getMonth() + 1).padStart(2, '0'));
                        }} className="rounded-lg px-2 py-1 text-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">›</button>
                      </div>
                    </div>
                    {!proceedsForSelectedMonth.length ? (
                      <p className="rounded-xl bg-gray-50 p-4 text-center text-xs text-gray-500 dark:bg-gray-900 dark:text-gray-400">Nenhum provento cadastrado para este mês. FIIs podem ser adicionados pelo botão “Registrar recebimento manual”.</p>
                    ) : (
                      <div className="space-y-2">
                        {proceedsForSelectedMonth.map((proceed: any) => (
                          <div key={proceed.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-3 dark:border-gray-700">
                            <div className="min-w-0">
                              <p className="font-semibold text-gray-800 dark:text-gray-100">{proceed.ticker} • {proceed.label}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {proceed.status === 'received' ? 'Recebido em ' + formatLocalDate(proceed.receivedDate || proceed.paymentDate) : (proceed.paymentDate ? 'Pagamento previsto para ' + formatLocalDate(proceed.paymentDate) : 'Data de pagamento não informada')}
                                {proceed.source === 'brapi' && proceed.paymentDateIsDeadline ? ' • prazo máximo informado' : ''}
                              </p>
                              {proceed.status !== 'received' && proceed.estimatedAmount > 0 && <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">Estimativa usando a posição atual: R$ {formatBRL(proceed.estimatedAmount)}. Ela considera a quantidade cadastrada até a data-com; confira o crédito real antes de confirmar.</p>}
                              {proceed.status !== 'received' && !(proceed.estimatedAmount > 0) && <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">Sem estimativa de quantidade elegível. Informe o valor efetivamente recebido ao confirmar.</p>}
                              {proceed.source === 'brapi' && proceed.verified === false && <p className="text-[10px] text-gray-400">Evento ainda não verificado em documento pelo provedor.</p>}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={'rounded-full px-2 py-1 text-[10px] font-bold ' + (proceed.status === 'received' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300')}>
                                {proceed.status === 'received' ? 'Confirmado' : 'Previsto'}
                              </span>
                              {proceed.status !== 'received' && <button type="button" onClick={() => startConfirmProceed(proceed)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">Confirmar recebimento</button>}
                              {proceed.status === 'received' && <span className="text-xs font-bold text-gray-800 dark:text-gray-100">R$ {formatBRL(proceed.amountReceived || 0)}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

        {confirmProceed && createPortal(
          <div className="fixed inset-0 z-[10002] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/70 p-3">
            <form role="dialog" aria-modal="true" onSubmit={handleConfirmInvestmentProceed} className="my-auto max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-gray-800">
              <div>
                <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100">Confirmar provento recebido</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">{confirmProceed.ticker} • {confirmProceed.label}. Este passo registra a receita na conta escolhida.</p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">Valor realmente recebido</label>
                <input required type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} value={confirmProceedAmount} onChange={e => setConfirmProceedAmount(formatCurrencyEntry(e.target.value, currencyMaskEnabled))} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">Data do crédito</label>
                <input required type="date" value={confirmProceedDate} onChange={e => setConfirmProceedDate(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">Conta em que recebeu</label>
                <select required value={confirmProceedAccount} onChange={e => setConfirmProceedAccount(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                  <option value="">Selecione uma conta</option>
                  {bankAccountsForProceeds.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmProceed(null)} className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-semibold text-gray-700 dark:bg-gray-700 dark:text-gray-200">Cancelar</button>
                <button type="submit" disabled={isSavingProceed || !bankAccountsForProceeds.length} className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white disabled:opacity-50">{isSavingProceed ? 'Salvando...' : 'Confirmar e efetivar'}</button>
              </div>
              {!bankAccountsForProceeds.length && <p className="text-xs text-red-600">Cadastre uma conta bancária antes de efetivar o recebimento.</p>}
            </form>
          </div>,
          document.body
        )}

        {manualProceedOpen && createPortal(
          <div className="fixed inset-0 z-[10002] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/70 p-3">
            <form role="dialog" aria-modal="true" onSubmit={handleSaveManualProceed} className="my-auto max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-gray-800">
              <div>
                <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100">Registrar provento recebido</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">Use esta opção para FIIs ou eventos que não apareceram no calendário. Ao salvar, a receita é efetivada na conta selecionada.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">Ticker</label>
                  <input required maxLength={8} value={manualProceedTicker} onChange={e => setManualProceedTicker(e.target.value.toUpperCase())} placeholder="Ex.: MXRF11" className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 uppercase text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">Tipo</label>
                  <select value={manualProceedLabel} onChange={e => setManualProceedLabel(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                    <option>Rendimento</option><option>Dividendo</option><option>JCP</option><option>Amortização</option><option>Outro provento</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">Valor recebido</label>
                  <input required type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} value={manualProceedAmount} onChange={e => setManualProceedAmount(formatCurrencyEntry(e.target.value, currencyMaskEnabled))} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">Data do crédito</label>
                  <input required type="date" value={manualProceedDate} onChange={e => setManualProceedDate(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">Conta do recebimento</label>
                  <select required value={manualProceedAccount} onChange={e => setManualProceedAccount(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                    <option value="">Selecione uma conta</option>
                    {bankAccountsForProceeds.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setManualProceedOpen(false)} className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-semibold text-gray-700 dark:bg-gray-700 dark:text-gray-200">Cancelar</button>
                <button type="submit" disabled={isSavingProceed || !bankAccountsForProceeds.length} className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white disabled:opacity-50">{isSavingProceed ? 'Salvando...' : 'Registrar como recebido'}</button>
              </div>
            </form>
          </div>,
          document.body
        )}

        {(isAddOpen || editingAsset) && createPortal(
          <div className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[9999] overflow-hidden p-2 sm:p-4 animate-fadeIn">
            <div className="h-full overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
              <div role="dialog" aria-modal="true" className="bg-white dark:bg-gray-800 w-full max-w-sm max-h-full my-auto overflow-y-auto overscroll-contain rounded-3xl p-4 sm:p-5 shadow-2xl space-y-2 border border-gray-100 dark:border-gray-700">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-gray-800 dark:text-gray-100">{editingAsset ? 'Editar Compra' : 'Adicionar Ativo'}</h3>
                <button onClick={() => { setIsAddOpen(false); setEditingAsset(null); }} className="text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 font-bold px-2 py-1">✕</button>
              </div>
              
              {assetError && <div className="p-3 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs font-medium rounded-lg">{assetError}</div>}
              
              <form onSubmit={editingAsset ? handleSaveEditAsset : handleSaveAsset} className="space-y-2 text-sm">
                
                <div className="relative">
                  <input type="text" placeholder="Buscar ativo (Ex: Itau, VALE3)" value={tickerInput} onChange={(e) => setTickerInput(e.target.value.toUpperCase())} className="w-full p-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl font-bold uppercase outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" required disabled={!!editingAsset} list="ticker-suggestions" />
                  <datalist id="ticker-suggestions">
                    {mergedTickersForSearch.map(t => <option key={t} value={t} />)}
                  </datalist>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                     <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Quantidade</label>
                     <input type="number" step="any" placeholder="Qtd" value={quantityInput} onChange={(e) => setQuantityInput(e.target.value)} className="w-full p-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" required />
                  </div>
                  <div>
                     <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Preço Unitário</label>
                     <input type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} value={displayUnitPrice} onChange={(e) => setDisplayUnitPrice(formatCurrencyEntry(e.target.value, currencyMaskEnabled))} className="w-full p-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" required />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                     <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Corretora</label>
                     <input type="text" placeholder="Ex: NuInvest" value={brokerInput} onChange={(e) => setBrokerInput(e.target.value)} className="w-full p-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" list="broker-suggestions" />
                     <datalist id="broker-suggestions">
                       {allBrokers.map(b => <option key={b} value={b} />)}
                     </datalist>
                  </div>
                  <div>
                     <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Data da Compra</label>
                     <input type="date" value={buyDateInput} onChange={(e) => setBuyDateInput(e.target.value)} className="w-full p-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" required />
                  </div>
                </div>
                <button type="submit" disabled={isSavingAsset} className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl mt-2 disabled:opacity-50 transition-colors shadow-md">
                   {isSavingAsset ? 'Salvando...' : (editingAsset ? 'Atualizar Compra' : 'Salvar na Carteira')}
                </button>
              </form>
              </div>
            </div>
          </div>,
          document.body
        )}

        {sellingAsset && createPortal(
          <div className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[9999] overflow-hidden p-2 sm:p-4 animate-fadeIn">
            <div className="h-full overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
              <div role="dialog" aria-modal="true" className="bg-white dark:bg-gray-800 w-full max-w-sm max-h-full my-auto overflow-y-auto overscroll-contain rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 border border-gray-100 dark:border-gray-700">
              <div className="flex justify-between items-center">
                 <h3 className="font-bold text-gray-800 dark:text-gray-100">Registrar Venda: {sellingAsset.ticker}</h3>
                 <button onClick={() => setSellingAsset(null)} className="text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 font-bold px-2 py-1">✕</button>
              </div>
              
              <div className="bg-gray-50 dark:bg-gray-900/50 p-3 rounded-xl text-xs text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
                Disponível em carteira: <b className="text-gray-800 dark:text-gray-200">{sellingAsset.totalQuantity} cotas</b><br/>
                PM Global: <b className="text-gray-800 dark:text-gray-200">R$ {formatBRL(sellingAsset.averagePM)}</b>
              </div>

              <form onSubmit={handleConfirmSale} className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Qtd. a Vender</label>
                    <input type="number" step="any" max={sellingAsset.totalQuantity} placeholder={`Max: ${sellingAsset.totalQuantity}`} value={sellQuantity} onChange={(e) => setSellQuantity(e.target.value)} className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" required />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Preço Unitário</label>
                    <input type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} value={displaySellUnitPrice} onChange={(e) => setDisplaySellUnitPrice(formatCurrencyEntry(e.target.value, currencyMaskEnabled))} className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-medium text-gray-800 dark:text-gray-100" required />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Taxas B3 / Custos</label>
                    <input type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} value={displaySellFees} onChange={(e) => setDisplaySellFees(formatCurrencyEntry(e.target.value, currencyMaskEnabled))} className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Data da Venda</label>
                    <input type="date" value={sellDate} onChange={(e) => setSellDate(e.target.value)} className="w-full p-2.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-100" required />
                  </div>
                </div>
                <button type="submit" className="w-full py-3.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl mt-2 transition-colors shadow-md">
                  Confirmar Venda & Apurar IR
                </button>
              </form>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    );
  };

  const History = () => {
    const [historyView, setHistoryView] = useState('invoices');
    const [managerFilters, setManagerFilters] = useState({ dateMode: 'invoice', dateGranularity: 'month', month: 'all', periodStart: '', periodEnd: '', type: 'all', status: 'all', methodId: 'all', category: 'all', person: 'all', search: '' });
    const [expandedManagerGroups, setExpandedManagerGroups] = useState<string[]>([]);
    const [editingTx, setEditingTx] = useState<any>(null);
    const [editForm, setEditForm] = useState<any>({ desc: '', totalAmount: '', date: '', category: '', subcategory: '', observation: '', methodId: 'pix' });
    const [editSplits, setEditSplits] = useState<any[]>([]);
    const [editHasSplits, setEditHasSplits] = useState(false);
    const [editSaleBuyers, setEditSaleBuyers] = useState<any[]>([]);
    const [editSaleAutoSplit, setEditSaleAutoSplit] = useState(false);
    const [editError, setEditError] = useState('');
    const [editCalcTarget, setEditCalcTarget] = useState<any>(null);
    const [updateScope, setUpdateScope] = useState('single');
    const [isUpdating, setIsUpdating] = useState(false);
    const editLeafCategory = categories.find((item: any) => item.id === editingTx?.categoryId) || null;
    const editParentCategory = categories.find((item: any) => item.id === editingTx?.parentCategoryId) || (editLeafCategory?.parentCategoryId ? categories.find((item: any) => item.id === editLeafCategory.parentCategoryId) : editLeafCategory);
    const editCategoryOptions = categories.filter((item: any) => item.type === editingTx?.type && !item.parentCategoryId && (!item.archived || item.id === editParentCategory?.id)).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
    const editCategoryNames = editCategoryOptions.map((item: any) => item.name);
    const categoryOptions = editingTx?.category && !editCategoryNames.includes(editParentCategory?.name || editingTx.category)
      ? [{ id: '', name: editParentCategory?.name || editingTx.parentCategory || editingTx.category, systemKey: editingTx.categorySystemKey === 'sales' ? 'sales' : '' }, ...editCategoryOptions]
      : editCategoryOptions;
    const selectedEditParentCategory = categoryOptions.find((item: any) => item.name === editForm.category);
    const editSubcategoryOptions = categories.filter((item: any) => item.parentCategoryId === selectedEditParentCategory?.id && (!item.archived || item.name === editForm.subcategory || item.id === editingTx?.categoryId)).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
    const selectedEditLeafCategory = editSubcategoryOptions.find((item: any) => item.name === editForm.subcategory) || selectedEditParentCategory;
    const [payingInvoice, setPayingInvoice] = useState<any>(null);
    const [invoicePaymentAccountId, setInvoicePaymentAccountId] = useState('');
    const [invoiceReceivedAccountId, setInvoiceReceivedAccountId] = useState('');
    const [thirdPartyReceivedDate, setThirdPartyReceivedDate] = useState('');
    const [settlementTx, setSettlementTx] = useState<any>(null);
    const [settlementAccountId, setSettlementAccountId] = useState('');
    const [settlementPaymentMode, setSettlementPaymentMode] = useState('account');
    const [settlementCreditCardId, setSettlementCreditCardId] = useState('');
    const bankAccounts = cards.filter((card: any) => card.brand === 'Conta/Pix');
    const creditCards = cards.filter((card: any) => (parseFloat(card.limit) || 0) > 0);

    const getLocalDateString = () => {
      const date = new Date();
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };
    const [settlementDate, setSettlementDate] = useState(() => getLocalDateString());
    const [invoicePaymentDate, setInvoicePaymentDate] = useState(() => getLocalDateString());
    const [markThirdPartiesReceived, setMarkThirdPartiesReceived] = useState(false);
    const [isPayingInvoice, setIsPayingInvoice] = useState(false);
    const [filtersExpanded, setFiltersExpanded] = useState(false);
    const [, forceDraftRender] = useState(0);
    const filtersHistDraft = filtersHistDraftRef.current;
    const setFiltersHistDraft = (updater: any) => {
      filtersHistDraftRef.current = typeof updater === 'function' ? updater(filtersHistDraftRef.current) : updater;
      forceDraftRender(version => version + 1);
    };

    const filterDateBasis = filtersHistDraft.dateBasis;
    const filterDateMode = filtersHistDraft.dateMode;
    const filterMonth = filtersHistDraft.month;
    const filterExactDate = filtersHistDraft.exactDate;
    const getMonthForDate = (value: any) => {
      if (!value) return '';
      const d = parseLocalDate(value);
      if (isNaN(d.getTime())) return '';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    };
    const availableInvoiceMonths = Array.from(new Set((transactions || []).map((tx: any) => getMonthForDate(tx?.date))))
      .filter(month => month !== '').sort().reverse() as string[];
    const availablePurchaseMonths = Array.from(new Set((transactions || []).map((tx: any) => getMonthForDate(tx?.purchaseDate || tx?.date))))
      .filter(month => month !== '').sort().reverse() as string[];
    const availableMonths = filterDateBasis === 'purchase' ? availablePurchaseMonths : availableInvoiceMonths;
    const setFilterDateBasis = (dateBasis: string) => setFiltersHistDraft(prev => ({
      ...prev,
      dateBasis,
      month: prev.month === 'all' || (dateBasis === 'purchase' ? availablePurchaseMonths : availableInvoiceMonths).includes(prev.month) ? prev.month : 'all',
      exactDate: ''
    }));
    const setFilterDateMode = (dateMode: string) => setFiltersHistDraft(prev => ({ ...prev, dateMode, month: 'all', exactDate: '' }));
    const setFilterMonth = (month: string) => setFiltersHistDraft(prev => ({ ...prev, month }));
    const setFilterExactDate = (exactDate: string) => setFiltersHistDraft(prev => ({ ...prev, exactDate }));
    const filterType = filtersHistDraft.type;
    const setFilterType = (type: string) => setFiltersHistDraft(prev => ({ ...prev, type }));
    const filterPerson = filtersHistDraft.person;
    const filterMethodId = filtersHistDraft.methodId;
    const setFilterMethodId = (methodId: string) => setFiltersHistDraft(prev => ({ ...prev, methodId }));
    const setFilterPerson = (person: string) => setFiltersHistDraft(prev => ({ ...prev, person }));
    
    const availableMethods = Array.from(new Map((transactions || []).map((tx: any) => [String(tx?.methodId || 'pix'), String(tx?.method || 'Pix/Conta')])).entries()).sort((a: any, b: any) => a[1].localeCompare(b[1], 'pt-BR', { sensitivity: 'base' }));
    const availablePersons = Array.from(new Set((transactions || []).flatMap(t => t.splits?.map((s: any) => String(s?.name || '')) || []))).filter(Boolean).sort() as string[];

    const groupedInvoices: any = {};
    
    const filteredTxsForHistory = (transactions || []).filter(tx => {
      if (!tx?.date) return false;
      const dateToFilter = filtersHist.dateBasis === 'purchase' ? (tx.purchaseDate || tx.date) : tx.date;
      if (filtersHist.dateMode === 'day' && filtersHist.exactDate && !String(dateToFilter || '').startsWith(filtersHist.exactDate)) return false;
      if (filtersHist.dateMode !== 'day' && filtersHist.month !== 'all' && filtersHist.month !== '' && getMonthForDate(dateToFilter) !== filtersHist.month) return false;
      if (filtersHist.type !== 'all' && String(tx.type) !== filtersHist.type) return false;
      if (filtersHist.methodId !== 'all' && String(tx.methodId || 'pix') !== filtersHist.methodId) return false;
      const descriptionQuery = filtersHist.description.trim().toLocaleLowerCase('pt-BR');
      if (descriptionQuery && !String(tx.desc || '').toLocaleLowerCase('pt-BR').includes(descriptionQuery)) return false;
      if (filtersHist.person === '__mine__') {
        if ((parseFloat(tx.myAmount) || 0) <= 0) return false;
      } else if (filtersHist.person !== 'all') {
        const hasPerson = tx.splits?.some((s: any) => String(s?.name) === filtersHist.person);
        if (!hasPerson) return false;
      }
      return true;
    });

    filteredTxsForHistory.forEach(tx => {
      const date = parseLocalDate(tx.date);
      const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const key = `${monthYear}|${tx.methodId}`;
      
      if (!groupedInvoices[key]) {
        groupedInvoices[key] = {
          id: key,
          monthYear,
          dateLabel: `${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`,
          methodId: tx.methodId,
          methodName: tx.method,
          card: cards.find(c => c.id === tx.methodId) || null,
          transactions: [],
          totalAmount: 0,
          myAmount: 0,
          isFullyPaid: true
        };
      }
      
      groupedInvoices[key].transactions.push(tx);
      groupedInvoices[key].totalAmount += (parseFloat(tx.totalAmount) || 0);
      groupedInvoices[key].myAmount += (parseFloat(tx.myAmount) || 0);
      
      if (tx.status !== 'paid') {
        groupedInvoices[key].isFullyPaid = false;
      }
    });

    const invoicesArray = Object.values(groupedInvoices)
      .filter((invoice: any) => !filtersHist.unpaidOnly || !invoice.isFullyPaid)
      .sort((a: any, b: any) => {
         const comparison = String(a.monthYear).localeCompare(String(b.monthYear));
         return invoiceSortDirection === 'asc' ? comparison : -comparison;
       });
    
    invoicesArray.forEach((inv: any) => {
        inv.transactions.sort((a: any, b: any) => {
           const dateA = parseLocalDate(a.purchaseDate || a.date).getTime();
           const dateB = parseLocalDate(b.purchaseDate || b.date).getTime();
           const comparison = (dateA || 0) - (dateB || 0);
           return invoiceSortDirection === 'asc' ? comparison : -comparison;
        });
    });

    const invoiceExportHeaders = [
      'ID', 'Tipo', 'Descrição', 'Categoria', 'Subcategoria', 'Observação',
      'Data da compra', 'Data da fatura', 'Data de efetivação',
      'Valor total (R$)', 'Minha parte (R$)', 'Forma de pagamento', 'Status',
      'Conta de efetivação', 'Pessoas e valores', 'Recebimentos por pessoa'
    ];
    const getFilteredInvoiceExportRows = () => {
      const transactionsToExport = invoicesArray.flatMap((invoice: any) => invoice.transactions || []);
      const exportAmount = (value: any) => {
        const amount = parseFloat(value) || 0;
        const roundingAdjustment = Math.sign(amount) * Number.EPSILON * Math.max(1, Math.abs(amount));
        return Math.round((amount + roundingAdjustment) * 100) / 100;
      };
      const rows = transactionsToExport.map((tx: any) => {
        const method = cards.find((card: any) => card.id === tx.methodId);
        const paymentAccount = cards.find((card: any) => card.id === tx.paymentAccountId);
        const splits = Array.isArray(tx.splits) ? tx.splits : [];
        const splitSummary = splits.map((split: any) => `${split.name || 'Pessoa'}: R$ ${exportAmount(split.amount).toFixed(2)}`).join(' | ');
        const receivedSummary = splits.filter((split: any) => split.paid || split.received).map((split: any) => {
          const account = cards.find((card: any) => card.id === (split.receivedAccountId || split.paymentAccountId));
          return `${split.name || 'Pessoa'}: R$ ${exportAmount(split.amount).toFixed(2)} recebido${split.receivedDate ? ` em ${split.receivedDate}` : ''}${account?.name ? ` na conta ${account.name}` : ''}`;
        }).join(' | ');
        return [
          tx.id, tx.type === 'income' ? 'Receita' : 'Despesa', tx.desc, tx.category, tx.subcategory, tx.observation,
          tx.purchaseDate || tx.date, tx.date,
          tx.paymentDate || (tx.type === 'income' && tx.status === 'paid' ? tx.date : ''),
          exportAmount(tx.totalAmount), exportAmount(tx.myAmount), method?.name || '', tx.status === 'paid' ? 'Efetivado' : 'Aberto',
          paymentAccount?.name || '', splitSummary, receivedSummary
        ];
      });
      return { transactionsToExport, rows: [invoiceExportHeaders, ...rows] };
    };

    const handleExportFilteredInvoices = () => {
      const { transactionsToExport, rows } = getFilteredInvoiceExportRows();
      if (!transactionsToExport.length) return;
      const csvEscape = (value: any) => `"${String(value ?? '').replace(/"/g, '""')}"`;
      const csv = '\uFEFF' + rows.map((row: any[], rowIndex: number) => row.map((value: any, columnIndex: number) => {
        const csvValue = rowIndex > 0 && (columnIndex === 9 || columnIndex === 10) ? Number(value || 0).toFixed(2).replace('.', ',') : value;
        return csvEscape(csvValue);
      }).join(';')).join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `lancamentos_faturas_${getLocalDateInputValue()}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    };

    const handleExportFilteredInvoicesToSheets = async () => {
      const { transactionsToExport, rows } = getFilteredInvoiceExportRows();
      if (!transactionsToExport.length || isExportingInvoicesToSheets) return;
      setIsExportingInvoicesToSheets(true);
      setInvoiceExportSheetUrl('');
      setInvoiceExportError('');
      try {
        const provider = new GoogleAuthProvider();
        provider.addScope('https://www.googleapis.com/auth/drive.file');
        provider.addScope('email');
        const authResult = await reauthenticateWithPopup(user, provider);
        const googleCredential = GoogleAuthProvider.credentialFromResult(authResult);
        if (!googleCredential?.accessToken) throw new Error('SHEETS_AUTH_REQUIRED');
        const idToken = await user.getIdToken();
        const response = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
          body: JSON.stringify({ action: 'exportFilteredInvoices', accessToken: googleCredential.accessToken, rows })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          const messages: Record<string, string> = {
            SHEETS_AUTH_REQUIRED: 'Autorize no Google a criação de planilhas e tente novamente.',
            SHEETS_PERMISSION_DENIED: 'O Google não autorizou a criação da planilha. Confira as permissões da conta.',
            SHEETS_CREATE_FAILED: 'Não foi possível criar a planilha no Google Sheets.',
            SHEETS_WRITE_FAILED: 'A planilha foi criada, mas não foi possível preencher os dados.'
          };
          throw new Error(messages[result.code] || 'Não foi possível exportar para o Google Sheets. Tente novamente.');
        }
        setInvoiceExportSheetUrl(String(result.url || ''));
      } catch (error: any) {
        setInvoiceExportError(error?.code === 'auth/popup-closed-by-user'
          ? 'Autorização do Google cancelada.'
          : (error?.message || 'Não foi possível exportar para o Google Sheets.'));
      } finally {
        setIsExportingInvoicesToSheets(false);
      }
    };

    const managerBaseTransactions = (transactions || []).filter(tx => !tx?.isCardPaymentEntry);
    const managerEffectiveTransactions = managerBaseTransactions.flatMap((tx: any) => {
      const movements: any[] = [];
      const saleHasReceivableParts = tx.type === 'income' && (tx.splits || []).some((split: any) => split?.isSaleReceivable);
      const paymentDate = String(tx.paymentDate || (tx.isCardPaidExpense ? (tx.purchaseDate || tx.date || '') : (tx.type === 'income' && tx.status === 'paid' && !saleHasReceivableParts ? (tx.date || '') : '')));
      if (tx.status === 'paid' && paymentDate && !saleHasReceivableParts) {
        movements.push({ ...tx, effectiveMovement: true, effectiveMovementKind: 'transaction', effectiveDate: paymentDate });
      }
      (tx.splits || []).forEach((split: any, index: number) => {
        const receivedDate = String(split?.receivedDate || '');
        const amount = Number(split?.amount) || 0;
        if (!split?.paid || !receivedDate || amount <= 0) return;
        const isExpenseReimbursement = tx.type === 'expense' && !split.isSaleReceivable;
        const receivedAccount = cards.find((card: any) => card.id === split.receivedAccountId);
        movements.push({
          id: `effective-split-${tx.id}-${index}`,
          groupId: `effective-split-${tx.id}-${index}`,
          type: 'income',
          desc: isExpenseReimbursement ? `Reembolso de ${tx.desc || 'despesa'} • ${split.name || 'Pessoa'}` : `Recebimento de ${tx.desc || 'venda'} • ${split.name || 'Comprador'}`,
          category: isExpenseReimbursement ? 'Reembolso de terceiros' : (tx.category || 'Vendas'),
          method: receivedAccount?.name || tx.method || 'Pix/Conta',
          methodId: split.receivedAccountId || tx.methodId || 'pix',
          totalAmount: amount,
          myAmount: amount,
          date: receivedDate,
          purchaseDate: receivedDate,
          paymentDate: receivedDate,
          status: 'paid',
          buyerName: split.name || '',
          splits: [],
          saleBuyers: [],
          effectiveMovement: true,
          effectiveMovementKind: 'split',
          effectiveDate: receivedDate,
          sourceType: tx.type,
          sourceDescription: tx.desc || 'Lançamento'
        });
      });
      return movements;
    });
    const managerDateTransactions = managerFilters.dateMode === 'effective' ? managerEffectiveTransactions : managerBaseTransactions;
    const getManagerDateValue = (tx: any, mode: string) => String(mode === 'effective' ? (tx.effectiveDate || '') : mode === 'purchase' ? (tx.purchaseDate || tx.date || '') : (tx.date || tx.purchaseDate || ''));
    const managerAvailableMonths = Array.from(new Set(managerDateTransactions.map((tx: any) => getManagerDateValue(tx, managerFilters.dateMode).slice(0, 7))))
      .filter(Boolean).sort().reverse();
    const managerAvailableCategories = Array.from(new Set(managerDateTransactions.map((tx: any) => String(tx?.category || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
    const managerAvailableMethods = Array.from(new Map(managerDateTransactions.map((tx: any) => [String(tx?.methodId || 'pix'), String(tx?.method || 'Pix/Conta')])).entries()).sort((a: any, b: any) => a[1].localeCompare(b[1], 'pt-BR', { sensitivity: 'base' }));
    const managerAvailablePeople = Array.from(new Set(managerDateTransactions.flatMap((tx: any) => [
      ...(tx?.splits || []).map((split: any) => String(split?.name || '').trim()),
      ...(tx?.saleBuyers || []).map((buyer: any) => String(buyer?.name || '').trim()),
      String(tx?.buyerName || '').trim()
    ]).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
    const managerToday = parseLocalDate(getLocalDateString());
    const managerSearch = managerFilters.search.trim().toLocaleLowerCase('pt-BR');
    const managerTransactions = managerDateTransactions.filter((tx: any) => {
      const selectedDate = getManagerDateValue(tx, managerFilters.dateMode);
      if (managerFilters.dateGranularity === 'period') {
        const selectedDateOnly = selectedDate.slice(0, 10);
        if (managerFilters.periodStart && selectedDateOnly < managerFilters.periodStart) return false;
        if (managerFilters.periodEnd && selectedDateOnly > managerFilters.periodEnd) return false;
      }
      if (managerFilters.dateGranularity !== 'period' && managerFilters.month !== 'all' && !selectedDate.startsWith(managerFilters.month)) return false;
      if (managerFilters.type !== 'all' && String(tx.type || '') !== managerFilters.type) return false;
      if (managerFilters.methodId !== 'all' && String(tx.methodId || 'pix') !== managerFilters.methodId) return false;
      if (managerFilters.category !== 'all' && String(tx.category || '') !== managerFilters.category) return false;
      if (managerFilters.person === '__mine__' && (parseFloat(tx.myAmount) || 0) <= 0) return false;
      if (managerFilters.person !== 'all' && managerFilters.person !== '__mine__') {
        const names = [
          ...(tx.splits || []).map((split: any) => String(split?.name || '')),
          ...(tx.saleBuyers || []).map((buyer: any) => String(buyer?.name || '')),
          String(tx.buyerName || '')
        ];
        if (!names.some(name => name.split(',').map((part: string) => part.trim()).includes(managerFilters.person))) return false;
      }
      if (managerFilters.dateMode !== 'effective') {
        if (managerFilters.status === 'paid' && tx.status !== 'paid') return false;
        if (managerFilters.status === 'pending' && tx.status === 'paid') return false;
        if (managerFilters.status === 'overdue') {
          const dueDate = parseLocalDate(String(tx.date || ''));
          if (tx.status === 'paid' || isNaN(dueDate.getTime()) || dueDate >= managerToday) return false;
        }
      }
      if (managerSearch) {
        const searchText = [tx.desc, tx.category, tx.method, tx.buyerName,
          ...(tx.splits || []).map((split: any) => split?.name),
          ...(tx.saleBuyers || []).map((buyer: any) => buyer?.name)
        ].join(' ').toLocaleLowerCase('pt-BR');
        if (!searchText.includes(managerSearch)) return false;
      }
      return true;
    });
    const managerGroupMap = managerTransactions.reduce((groups: Record<string, any>, tx: any) => {
      const id = String(tx.groupId || tx.id);
      if (!groups[id]) groups[id] = { id, transactions: [] };
      groups[id].transactions.push(tx);
      return groups;
    }, {});
    const managerGroups = Object.values(managerGroupMap).map((group: any) => {
      group.transactions.sort((a: any, b: any) => String(a.date || '').localeCompare(String(b.date || '')));
      const totalAmount = group.transactions.reduce((sum: number, tx: any) => sum + (parseFloat(tx.totalAmount) || 0), 0);
      const ownAmount = group.transactions.reduce((sum: number, tx: any) => sum + (parseFloat(tx.myAmount) || 0), 0);
      const paidCount = group.transactions.filter((tx: any) => tx.status === 'paid').length;
      const first = group.transactions[0];
      const last = group.transactions[group.transactions.length - 1];
      return {
        ...group,
        title: String(first.desc || 'Lançamento').replace(/\s\(\d+\/\d+\)$/, ''),
        type: first.type,
        method: first.method || 'Pix/Conta',
        category: first.category || 'Sem categoria',
        totalAmount,
        ownAmount,
        paidCount,
        statusLabel: paidCount === group.transactions.length ? 'Pago' : paidCount > 0 ? 'Parcial' : 'Pendente',
        sortDate: String(managerFilters.dateMode === 'effective' ? (last.effectiveDate || last.paymentDate || last.date || '') : managerFilters.dateMode === 'purchase' ? (first.purchaseDate || first.date || '') : (last.date || last.purchaseDate || '')),
        sortDateLabel: managerFilters.dateMode === 'effective' ? 'Efetivação / recebimento' : managerFilters.dateMode === 'purchase' ? 'Compra' : 'Lançamento / fatura'
      };
    }).sort((a: any, b: any) => b.sortDate.localeCompare(a.sortDate));
    const managerExpenses = managerTransactions.filter((tx: any) => tx.type === 'expense');
    const managerIncome = managerTransactions.filter((tx: any) => tx.type === 'income');
    const managerGrossExpenses = managerExpenses.reduce((sum: number, tx: any) => sum + (parseFloat(tx.totalAmount) || 0), 0);
    const managerOwnExpenses = managerExpenses.reduce((sum: number, tx: any) => sum + (parseFloat(tx.myAmount) || 0), 0);
    const managerPendingThirdParties = managerExpenses.reduce((sum: number, tx: any) => sum + (tx.splits || [])
      .filter((split: any) => !split?.paid && !split?.isSaleReceivable)
      .reduce((splitSum: number, split: any) => splitSum + (parseFloat(split?.amount) || 0), 0), 0);
    const managerReceivedReimbursements = managerTransactions.filter((tx: any) => tx.effectiveMovementKind === 'split' && tx.sourceType === 'expense')
      .reduce((sum: number, tx: any) => sum + (parseFloat(tx.totalAmount) || 0), 0);
    const managerIncomeTotal = managerIncome.reduce((sum: number, tx: any) => sum + (parseFloat(tx.totalAmount) || 0), 0);
    const managerEffectiveMode = managerFilters.dateMode === 'effective';
    const updateManagerFilter = (field: string, value: string) => setManagerFilters(previous => {
      if (field === 'dateMode') {
        const dateSource = value === 'effective' ? managerEffectiveTransactions : managerBaseTransactions;
        const availableMonthsForBasis = Array.from(new Set(dateSource.map((tx: any) => getManagerDateValue(tx, value).slice(0, 7)))).filter(Boolean);
        return { ...previous, dateMode: value, status: value === 'effective' ? 'all' : previous.status, month: previous.month === 'all' || availableMonthsForBasis.includes(previous.month) ? previous.month : 'all' };
      }
      if (field === 'periodStart') return { ...previous, periodStart: value, periodEnd: value };
      if (field === 'periodEnd') return { ...previous, periodEnd: value };
      return { ...previous, [field]: value };
    });
    const clearManagerFilters = () => setManagerFilters({ dateMode: 'invoice', dateGranularity: 'month', month: 'all', periodStart: '', periodEnd: '', type: 'all', status: 'all', methodId: 'all', category: 'all', person: 'all', search: '' });
    const toggleManagerGroup = (id: string) => setExpandedManagerGroups(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id]);
    const setAllManagerGroupsExpanded = (expanded: boolean) => setExpandedManagerGroups(expanded ? managerGroups.map((group: any) => group.id) : []);

    const handlePayInvoice = (invoice: any) => {
      setInvoicePaymentDate(getLocalDateString());
      setMarkThirdPartiesReceived(false);
      const defaultAccountId = cards.find((card: any) => card.isDefaultAccount && card.brand === 'Conta/Pix')?.id || '';
      setInvoicePaymentAccountId(defaultAccountId);
      setInvoiceReceivedAccountId(defaultAccountId);
      setThirdPartyReceivedDate(getLocalDateString());
      setPayingInvoice(invoice);
    };

    const handleConfirmPayInvoice = async (e: any) => {
      e.preventDefault();
      if (!user || !payingInvoice || !invoicePaymentDate || !invoicePaymentAccountId || (markThirdPartiesReceived && (!invoiceReceivedAccountId || !thirdPartyReceivedDate))) return;
      setIsPayingInvoice(true);
      try {
        const updatePromises = payingInvoice.transactions.map((tx: any) => {
          const changes: any = {};
          if (tx.status !== 'paid') {
            changes.status = 'paid';
            changes.paymentDate = invoicePaymentDate;
            changes.settlementAccountId = invoicePaymentAccountId;
          }
          if (markThirdPartiesReceived && tx.splits?.length) {
            changes.splits = tx.splits.map((split: any) => {
              if (!split?.name) return split;
              return {
                ...split,
                paid: true,
                receivedAccountId: split.receivedAccountId || invoiceReceivedAccountId,
                receivedDate: split.receivedDate || thirdPartyReceivedDate
              };
            });
          }
          return Object.keys(changes).length
            ? updateDoc(doc(db, 'users', user.uid, 'transactions', tx.id), changes)
            : Promise.resolve();
        });

        await Promise.all(updatePromises);
        setPayingInvoice(null);
      } catch (err) {
        console.error("Erro ao pagar fatura", err);
      } finally {
        setIsPayingInvoice(false);
      }
    };

    const handleToggleStatus = async (tx: any) => {
      if (!user || tx.isSaleReceivable || (tx.splits || []).some((split: any) => split?.isSaleReceivable)) return;
      try {
        if (tx.status !== 'paid') {
          setSettlementTx(tx);
          setSettlementDate(getLocalDateString());
          setSettlementPaymentMode('account');
          setSettlementCreditCardId(creditCards[0]?.id || '');
          setSettlementAccountId(tx.settlementAccountId || cards.find((card: any) => card.isDefaultAccount && card.brand === 'Conta/Pix')?.id || '');
          return;
        }
        if (tx.isCardPaidExpense && Array.isArray(tx.linkedCardTransactionIds)) {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', user.uid, 'transactions', tx.id), {
            status: 'pending', paymentDate: '', settlementAccountId: '', myPaid: false,
            isCardPaidExpense: false, settlementMethod: '', settlementCardId: '', linkedCardTransactionIds: []
          });
          tx.linkedCardTransactionIds.forEach((linkedId: string) => batch.delete(doc(db, 'users', user.uid, 'transactions', linkedId)));
          await batch.commit();
          return;
        }
        await updateDoc(doc(db, 'users', user.uid, 'transactions', tx.id), {
          status: 'pending', paymentDate: '', settlementAccountId: ''
        });
      } catch (err) { console.error(err); }
    };

    const handleConfirmSettlement = async (e: any) => {
      e.preventDefault();
      if (!user || !settlementTx || !settlementDate) return;
      const payingWithCreditCard = settlementTx.type === 'expense' && settlementPaymentMode === 'credit-card';
      if (payingWithCreditCard && !settlementCreditCardId) return;
      if (!payingWithCreditCard && !settlementAccountId) return;
      try {
        if (payingWithCreditCard) {
          const creditCard = creditCards.find((card: any) => card.id === settlementCreditCardId);
          if (!creditCard) return;
          const sourceRef = doc(db, 'users', user.uid, 'transactions', settlementTx.id);
          const cardChargeRef = doc(collection(db, 'users', user.uid, 'transactions'));
          const batch = writeBatch(db);
          let statementDate = settlementDate;
          const closingDay = parseInt(creditCard.closingDay, 10);
          const dueDay = parseInt(creditCard.dueDay, 10);
          if (Number.isInteger(closingDay) && Number.isInteger(dueDay) && closingDay > 0 && dueDay > 0) {
            const paidDate = new Date(settlementDate + 'T12:00:00');
            let targetMonth = paidDate.getMonth();
            let targetYear = paidDate.getFullYear();
            if (paidDate.getDate() >= closingDay) targetMonth += 1;
            if (dueDay < closingDay) targetMonth += 1;
            const dueDate = new Date(targetYear, targetMonth, dueDay, 12);
            if (!isNaN(dueDate.getTime())) statementDate = dueDate.toISOString().split('T')[0];
          }

          batch.update(sourceRef, {
            status: 'paid',
            paymentDate: settlementDate,
            settlementAccountId: '',
            myPaid: true,
            isCardPaidExpense: true,
            settlementMethod: 'credit-card',
            settlementCardId: creditCard.id,
            linkedCardTransactionIds: [cardChargeRef.id]
          });
          batch.set(cardChargeRef, {
            type: 'expense',
            desc: `Pagamento via cartão: ${settlementTx.desc || 'Despesa'}`,
            category: settlementTx.category || '',
            observation: settlementTx.observation || '',
            totalAmount: parseFloat(settlementTx.totalAmount) || 0,
            myAmount: 0,
            purchaseDate: settlementDate,
            date: statementDate,
            method: creditCard.name,
            methodId: creditCard.id,
            splits: [],
            groupId: `card-settlement-${settlementTx.id}`,
            status: 'pending',
            myPaid: true,
            paymentDate: '',
            settlementAccountId: '',
            isCardPaymentEntry: true,
            sourceExpenseId: settlementTx.id,
            createdAt: new Date().toISOString()
          });
          await batch.commit();
        } else {
          await updateDoc(doc(db, 'users', user.uid, 'transactions', settlementTx.id), {
            status: 'paid',
            paymentDate: settlementDate,
            settlementAccountId
          });
        }
        setSettlementTx(null);
        setSettlementPaymentMode('account');
      } catch (err) { console.error('Erro ao efetivar lançamento', err); }
    };

    const openEditModal = (tx: any) => {
      if (tx.status === 'paid') return;
      setEditError('');
      setEditingTx(tx);
      const editAmount = Number(tx.totalAmount);
      const txLeafCategory = categories.find((item: any) => item.id === tx.categoryId) || categories.find((item: any) => item.name === tx.category) || null;
      const txParentCategory = categories.find((item: any) => item.id === tx.parentCategoryId) || (txLeafCategory?.parentCategoryId ? categories.find((item: any) => item.id === txLeafCategory.parentCategoryId) : txLeafCategory);
      setEditForm({
        desc: tx.desc || '',
        totalAmount: Number.isFinite(editAmount) ? formatCurrencyValueForEntry(editAmount, currencyMaskEnabled) : '',
        date: tx.date || '',
        category: txParentCategory?.name || tx.parentCategory || tx.category || '',
        subcategory: txLeafCategory?.parentCategoryId ? txLeafCategory.name : (tx.subcategory || ''),
        observation: tx.observation || '',
        methodId: tx.methodId || cards.find((card: any) => card.id === tx.methodId || card.name === tx.method)?.id || 'pix',
        isPersonSettlement: Boolean(tx.isPersonSettlement),
        settlementPerson: tx.settlementPerson || ''
      });
      const normalizedSplits = (Array.isArray(tx.splits) ? tx.splits : []).map((split: any) => ({
        ...split,
        amount: Number(split.amount) || 0,
        displayAmount: formatCurrencyValueForEntry(Number(split.amount) || 0, currencyMaskEnabled)
      }));
      setEditSplits(normalizedSplits.length ? normalizedSplits : [{ name: '', amount: 0, displayAmount: '', paid: false }]);
      setEditHasSplits(tx.type === 'expense' && normalizedSplits.length > 0);
      const receivableSplits = normalizedSplits.filter((split: any) => split.isSaleReceivable);
      const storedBuyers = Array.isArray(tx.saleBuyers) && tx.saleBuyers.length
        ? tx.saleBuyers
        : receivableSplits.length
          ? receivableSplits
          : String(tx.buyerName || '').split(',').map((name: string) => name.trim()).filter(Boolean).map((name: string) => ({ name, amount: 0 }));
      const normalizedBuyers = storedBuyers.map((buyer: any) => {
        const split = receivableSplits.find((item: any) => String(item.name || '').trim() === String(buyer.name || '').trim());
        const amount = Number(split?.amount ?? buyer.amount) || 0;
        return {
          ...buyer,
          name: String(buyer.name || ''),
          amount,
          displayAmount: formatCurrencyValueForEntry(amount, currencyMaskEnabled),
          paid: Boolean(split?.paid ?? buyer.paid),
          receivedAccountId: split?.receivedAccountId || buyer.receivedAccountId || '',
          receivedDate: split?.receivedDate || buyer.receivedDate || ''
        };
      });
      setEditSaleBuyers(normalizedBuyers);
      const equalBuyerAmounts = normalizedBuyers.length < 2 || normalizedBuyers.every((buyer: any) => Math.abs((Number(buyer.amount) || 0) - (Number(normalizedBuyers[0].amount) || 0)) < 0.01);
      setEditSaleAutoSplit(equalBuyerAmounts);
      setEditError('');
      setUpdateScope('single');
    };

    const handleEditSplitChange = (index: number, field: string, value: any) => {
      setEditSplits(previous => previous.map((split, i) => {
        if (i !== index) return split;
        if (field === 'displayAmount') {
          const displayAmount = formatCurrencyEntry(value, currencyMaskEnabled);
          return { ...split, displayAmount, amount: parseCurrencyToNumber(displayAmount, currencyMaskEnabled) };
        }
        return { ...split, [field]: value };
      }));
    };

    const handleEditBuyerChange = (index: number, field: string, value: any) => {
      if (field === 'displayAmount') {
        const displayAmount = formatCurrencyEntry(value, currencyMaskEnabled);
        setEditSaleAutoSplit(false);
        setEditSaleBuyers(previous => previous.map((buyer, i) => i === index
          ? { ...buyer, displayAmount, amount: parseCurrencyToNumber(displayAmount, currencyMaskEnabled) }
          : buyer));
        return;
      }
      setEditSaleBuyers(previous => previous.map((buyer, i) => i === index ? { ...buyer, [field]: value } : buyer));
    };

    const addEditSaleBuyer = () => {
      setEditSaleBuyers(previous => [...previous, { name: '', amount: 0, displayAmount: '', paid: false }]);
    };

    useEffect(() => {
      if (!editingTx || !editSaleAutoSplit || editingTx.type !== 'income' || !isSalesCategory(categories.find((item: any) => item.type === 'income' && !item.parentCategoryId && item.name === editForm.category) || editForm.category) || !editSaleBuyers.length) return;
      const totalCents = Math.round((parseCurrencyToNumber(editForm.totalAmount, currencyMaskEnabled) || 0) * 100);
      const baseCents = Math.floor(totalCents / editSaleBuyers.length);
      const remainingCents = totalCents - baseCents * editSaleBuyers.length;
      setEditSaleBuyers(previous => previous.map((buyer, index) => {
        const amount = (baseCents + (index < remainingCents ? 1 : 0)) / 100;
        return { ...buyer, amount, displayAmount: formatCurrencyValueForEntry(amount, currencyMaskEnabled) };
      }));
    }, [editingTx, editForm.category, editForm.totalAmount, editSaleAutoSplit, editSaleBuyers.length, currencyMaskEnabled]);

    useEffect(() => {
      if (editingTx || settlementTx) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = 'auto';
      }
      return () => { document.body.style.overflow = 'auto'; };
    }, [editingTx, settlementTx]);

    const handleSaveEdit = async (e: any) => {
      e.preventDefault();
      if (!user || !editingTx) return;
      setEditError('');
      const latestEditingTx = transactions.find((tx: any) => tx.id === editingTx.id) || editingTx;
      if (latestEditingTx.status === 'paid') {
        setEditError('Este lançamento está efetivado. Reabra-o antes de editar.');
        return;
      }
      const parsedTotal = parseCurrencyToNumber(editForm.totalAmount, currencyMaskEnabled) || 0;
      const newTotal = Math.round((parsedTotal + Number.EPSILON) * 100) / 100;
      const isExpenseWithSplits = editingTx.type === 'expense' && editHasSplits;
      const cleanedSplits = isExpenseWithSplits
        ? editSplits.filter((split: any) => String(split.name || '').trim()).map((split: any) => {
            const { displayAmount, ...splitData } = split;
            return {
              ...splitData,
              name: String(split.name || '').trim(),
              amount: Math.round(((parseCurrencyToNumber(displayAmount, currencyMaskEnabled) || 0) + Number.EPSILON) * 100) / 100
            };
          })
        : [];
      const splitTotal = cleanedSplits.reduce((sum: number, split: any) => sum + split.amount, 0);
      const selectedEditCategory = categories.find((item: any) => item.type === editingTx.type && !item.parentCategoryId && item.name === editForm.category);
      const isSaleIncome = editingTx.type === 'income' && isSalesCategory(selectedEditCategory || (editingTx.categorySystemKey === 'sales' && editForm.category === editingTx.category ? editingTx : editForm.category));
      const cleanedBuyers = isSaleIncome
        ? editSaleBuyers.filter((buyer: any) => String(buyer.name || '').trim()).map((buyer: any) => ({
            ...buyer,
            name: String(buyer.name || '').trim(),
            amount: Math.round(((parseCurrencyToNumber(buyer.displayAmount, currencyMaskEnabled) || 0) + Number.EPSILON) * 100) / 100
          }))
        : [];
      const buyerTotal = cleanedBuyers.reduce((sum: number, buyer: any) => sum + buyer.amount, 0);

      if (personSettlementEnabled && editForm.isPersonSettlement && !String(editForm.settlementPerson || '').trim()) { setEditError('Informe a pessoa ou instituição deste acerto.'); return; }
      if (newTotal <= 0) {
        setEditError('Informe um valor total maior que zero.');
        return;
      }
      if (isExpenseWithSplits && splitTotal > newTotal + 0.01) {
        setEditError('A soma das divisões não pode ser maior que o valor total da despesa.');
        return;
      }
      if (isSaleIncome && (!cleanedBuyers.length || cleanedBuyers.length !== editSaleBuyers.length || Math.abs(buyerTotal - newTotal) > 0.05)) {
        setEditError('Informe o nome de todos os compradores e confira se a soma dos valores corresponde ao total da venda.');
        return;
      }

      setIsUpdating(true);
      try {
        let targets = [editingTx];
        if (updateScope === 'future' && editingTx.groupId) {
          targets = transactions.filter(t => t.groupId === editingTx.groupId && t.date >= editingTx.date && t.status !== 'paid');
        }

        const promises = targets.map((t: any) => {
          const previousTotal = Number(t.totalAmount) || 0;
          const ratio = previousTotal > 0 ? ((Number(t.myAmount) || 0) / previousTotal) : 1;
          const newMyAmount = editingTx.type === 'expense'
            ? (isExpenseWithSplits ? Math.round((newTotal - splitTotal + Number.EPSILON) * 100) / 100 : newTotal)
            : isSaleIncome
              ? newTotal
              : Math.round((newTotal * ratio + Number.EPSILON) * 100) / 100;

          let updatedSplits = Array.isArray(t.splits) ? t.splits : [];
          if (isExpenseWithSplits) {
            updatedSplits = cleanedSplits.map((split: any) => {
              const existing = updatedSplits.find((item: any) => String(item.name || '').trim() === split.name);
              return { ...existing, ...split };
            });
          } else if (editingTx.type === 'expense' && !editHasSplits) {
            updatedSplits = [];
          } else if (isSaleIncome) {
            updatedSplits = t.isSaleReceivable
              ? cleanedBuyers.map((buyer: any) => {
                  const existing = updatedSplits.find((item: any) => item.isSaleReceivable && String(item.name || '').trim() === buyer.name);
                  const { displayAmount, ...buyerData } = buyer;
                  return {
                    ...existing,
                    ...buyerData,
                    isSaleReceivable: true,
                    paid: Boolean(buyer.paid),
                    receivedAccountId: buyer.receivedAccountId || existing?.receivedAccountId || '',
                    receivedDate: buyer.receivedDate || existing?.receivedDate || ''
                  };
                })
              : updatedSplits.filter((item: any) => !item.isSaleReceivable);
          }

          const changes: any = {
            desc: updateScope === 'future' ? t.desc : editForm.desc,
            totalAmount: newTotal,
            myAmount: newMyAmount,
            date: updateScope === 'single' ? editForm.date : t.date,
            category: selectedEditLeafCategory?.name || editForm.category,
            categoryId: selectedEditLeafCategory?.id || selectedEditParentCategory?.id || (isSaleIncome ? 'income_sales' : ''),
            categorySystemKey: selectedEditParentCategory?.systemKey || (isSaleIncome ? 'sales' : ''),
            parentCategoryId: selectedEditParentCategory?.id || '',
            parentCategory: selectedEditParentCategory?.name || editForm.category,
            subcategory: selectedEditLeafCategory?.id && selectedEditLeafCategory.id !== selectedEditParentCategory?.id ? selectedEditLeafCategory.name : '',
            observation: editForm.observation.trim(),
            isPersonSettlement: personSettlementEnabled ? Boolean(editForm.isPersonSettlement) : Boolean(t.isPersonSettlement),
            settlementPerson: personSettlementEnabled ? (editForm.isPersonSettlement ? String(editForm.settlementPerson || '').trim() : '') : (t.settlementPerson || ''),
            settlementPaid: !personSettlementEnabled ? Boolean(t.settlementPaid) : (editForm.isPersonSettlement && String(editForm.settlementPerson || '').trim() === String(t.settlementPerson || '').trim() ? Boolean(t.settlementPaid) : false),
            splits: updatedSplits
          };
          if (editingTx.type === 'expense' && !editingTx.isCardPaidExpense && !editingTx.isCardPaymentEntry) {
            const originalMethodId = editingTx.methodId || cards.find((card: any) => card.name === editingTx.method)?.id || 'pix';
            const nextMethodId = editForm.methodId || 'pix';
            if (String(nextMethodId) !== String(originalMethodId)) {
              const selectedCard = cards.find((card: any) => card.id === nextMethodId);
              changes.methodId = nextMethodId;
              changes.method = nextMethodId === 'pix' ? 'Pix/Débito' : (selectedCard?.name || editingTx.method || 'Pix/Débito');
            }
          }
          if (editingTx.type === 'income' && isSaleIncome) {
            changes.saleBuyers = cleanedBuyers.map(({ displayAmount, ...buyer }: any) => ({ name: buyer.name, amount: buyer.amount }));
            changes.buyerName = cleanedBuyers.map((buyer: any) => buyer.name).join(', ');
          }
          return updateDoc(doc(db, 'users', user.uid, 'transactions', t.id), changes);
        });

        await Promise.all(promises);
        setEditingTx(null);
      } catch (err) {
        console.error(err);
        setEditError('Não foi possível salvar as alterações. Tente novamente.');
      } finally {
        setIsUpdating(false);
      }
    };
    const historySubnav = (
      <div className="mb-5 flex rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
        <button type="button" onClick={() => setHistoryView('invoices')} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${historyView === 'invoices' ? 'bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-blue-300' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}>Faturas</button>
        <button type="button" onClick={() => setHistoryView('manager')} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${historyView === 'manager' ? 'bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-blue-300' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}>Visão Gerencial</button>
      </div>
    );

    if (historyView === 'manager') {
    const managerAllExpanded = managerGroups.length > 0 && managerGroups.every((group: any) => expandedManagerGroups.includes(group.id));
      const managerSelectClass = 'w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100';
      return (
        <div className="animate-fadeIn pb-8">
          {historySubnav}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">Visão Gerencial</h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Resumo e auditoria dos lançamentos conforme os filtros.</p>
            </div>
            <button type="button" onClick={clearManagerFilters} className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50">Limpar filtros</button>
          </div>

          <section className="mb-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-3">
              <span className="mb-1 block text-xs font-bold text-gray-600 dark:text-gray-300">Considerar data por</span>
              <div className="grid grid-cols-3 rounded-lg bg-gray-100 p-1 dark:bg-gray-700">
                <button type="button" onClick={() => updateManagerFilter('dateMode', 'purchase')} className={`rounded-md px-2 py-1.5 text-[10px] font-semibold sm:text-xs ${managerFilters.dateMode === 'purchase' ? 'bg-white text-blue-700 shadow-sm dark:bg-gray-600 dark:text-blue-200' : 'text-gray-500 dark:text-gray-300'}`}>Compra</button>
                <button type="button" onClick={() => updateManagerFilter('dateMode', 'invoice')} className={`rounded-md px-2 py-1.5 text-[10px] font-semibold sm:text-xs ${managerFilters.dateMode === 'invoice' ? 'bg-white text-blue-700 shadow-sm dark:bg-gray-600 dark:text-blue-200' : 'text-gray-500 dark:text-gray-300'}`}>Lançamento / fatura</button>
                <button type="button" onClick={() => updateManagerFilter('dateMode', 'effective')} className={`rounded-md px-2 py-1.5 text-[10px] font-semibold sm:text-xs ${managerFilters.dateMode === 'effective' ? 'bg-white text-blue-700 shadow-sm dark:bg-gray-600 dark:text-blue-200' : 'text-gray-500 dark:text-gray-300'}`}>Efetivação</button>
              </div>
            </div>
            <p className="mb-3 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs font-medium text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
              Filtro aplicado: {managerFilters.dateMode === 'effective' ? 'Data de efetivação / recebimento' : managerFilters.dateMode === 'purchase' ? 'Data da compra' : 'Data do lançamento / fatura'} • {managerFilters.dateGranularity === 'period' ? (managerFilters.periodStart ? `${formatLocalDate(managerFilters.periodStart)} a ${formatLocalDate(managerFilters.periodEnd || managerFilters.periodStart)}` : 'Todos os períodos') : (managerFilters.month === 'all' ? 'Todos os meses' : `${managerFilters.month.slice(5, 7)}/${managerFilters.month.slice(0, 4)}`)}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Filtrar por
                <select value={managerFilters.dateGranularity} onChange={e => updateManagerFilter('dateGranularity', e.target.value)} className={`${managerSelectClass} mt-1 font-normal`}>
                  <option value="month">Mês</option><option value="period">Período</option>
                </select>
              </label>
              {managerFilters.dateGranularity === 'period' ? (
                <>
                  <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Data inicial
                    <input type="date" value={managerFilters.periodStart} onChange={e => updateManagerFilter('periodStart', e.target.value)} className={`${managerSelectClass} mt-1 font-normal`} />
                  </label>
                  <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Data final
                    <input type="date" value={managerFilters.periodEnd} min={managerFilters.periodStart || undefined} disabled={!managerFilters.periodStart} onChange={e => updateManagerFilter('periodEnd', e.target.value)} className={`${managerSelectClass} mt-1 font-normal disabled:opacity-60`} />
                  </label>
                </>
              ) : (
                <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Mês
                  <select value={managerFilters.month} onChange={e => updateManagerFilter('month', e.target.value)} className={`${managerSelectClass} mt-1 font-normal`}>
                    <option value="all">Todos os meses</option>
                    {managerAvailableMonths.map((month: string) => <option key={month} value={month}>{`${month.slice(5, 7)}/${month.slice(0, 4)}`}</option>)}
                  </select>
                </label>
              )}
              <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Tipo
                <select value={managerFilters.type} onChange={e => updateManagerFilter('type', e.target.value)} className={`${managerSelectClass} mt-1 font-normal`}>
                  <option value="all">Receitas e despesas</option><option value="expense">Despesas</option><option value="income">Receitas</option>
                </select>
              </label>
              <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Situação do lançamento
                <select value={managerFilters.status} onChange={e => updateManagerFilter('status', e.target.value)} disabled={managerEffectiveMode} className={`${managerSelectClass} mt-1 font-normal disabled:opacity-60`}>
                  <option value="all">Todas</option><option value="pending">Pendente</option><option value="paid">Pago / recebido</option><option value="overdue">Atrasado pela data do lançamento</option>
                </select>
                {managerEffectiveMode && <span className="mt-1 block text-[10px] font-normal text-gray-400">Este recorte mostra apenas movimentações efetivadas.</span>}
              </label>
              <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Cartão / conta
                <select value={managerFilters.methodId} onChange={e => updateManagerFilter('methodId', e.target.value)} className={`${managerSelectClass} mt-1 font-normal`}>
                  <option value="all">Todos</option>
                  {managerAvailableMethods.map(([id, name]: any) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Categoria
                <select value={managerFilters.category} onChange={e => updateManagerFilter('category', e.target.value)} className={`${managerSelectClass} mt-1 font-normal`}>
                  <option value="all">Todas</option>
                  {managerAvailableCategories.map((category: string) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <label className="text-xs font-bold text-gray-600 dark:text-gray-300">Pessoa
                <select value={managerFilters.person} onChange={e => updateManagerFilter('person', e.target.value)} className={`${managerSelectClass} mt-1 font-normal`}>
                  <option value="all">Todas</option><option value="__mine__">Minha parte</option>
                  {managerAvailablePeople.map((person: string) => <option key={person} value={person}>{person}</option>)}
                </select>
              </label>
              <label className="text-xs font-bold text-gray-600 dark:text-gray-300 sm:col-span-2">Buscar descrição, cartão ou pessoa
                <input type="search" value={managerFilters.search} onChange={e => updateManagerFilter('search', e.target.value)} placeholder="Ex.: mercado, Nubank, Ana..." className={`${managerSelectClass} mt-1 font-normal`} />
              </label>
            </div>
          </section>

          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              { label: managerEffectiveMode ? 'Despesas efetivadas' : 'Despesas lançadas', value: managerGrossExpenses, note: managerEffectiveMode ? 'Saídas registradas na data de efetivação' : 'Bruto; exclui linhas auxiliares de fatura', color: 'text-gray-900 dark:text-gray-100' },
              { label: 'Sua parte nas despesas', value: managerOwnExpenses, note: 'Usa o valor pessoal de cada lançamento', color: 'text-blue-700 dark:text-blue-300' },
              { label: managerEffectiveMode ? 'Reembolsos recebidos' : 'Reembolsos pendentes', value: managerEffectiveMode ? managerReceivedReimbursements : managerPendingThirdParties, note: managerEffectiveMode ? 'Partes recebidas nas datas registradas' : 'Divisões de despesas ainda não pagas', color: 'text-amber-700 dark:text-amber-300' },
              { label: managerEffectiveMode ? 'Recebimentos efetivados' : 'Receitas lançadas', value: managerIncomeTotal, note: managerEffectiveMode ? 'Inclui receitas e recebimentos de partes' : 'Bruto; pode incluir valores a receber', color: 'text-emerald-700 dark:text-emerald-300' }
            ].map(item => (
              <div key={item.label} className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800">
                <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">{item.label}</p>
                <p className={`mt-1 text-lg font-bold ${item.color}`}>R$ {formatBRL(item.value)}</p>
                <p className="mt-1 text-[10px] leading-snug text-gray-400 dark:text-gray-500">{item.note}</p>
              </div>
            ))}
          </div>

          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-500 dark:text-gray-400">{isLoading ? 'Sincronizando lançamentos…' : `${managerGroups.length} grupos • ${managerTransactions.length} lançamentos neste recorte`}</p>
            <button type="button" onClick={() => setAllManagerGroupsExpanded(!managerAllExpanded)} disabled={managerGroups.length === 0} className="rounded-lg px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:text-blue-300 dark:hover:bg-blue-900/30">{managerAllExpanded ? 'Recolher todos' : 'Expandir todos'}</button>
          </div>
          <p className="mb-3 text-[10px] text-gray-400 dark:text-gray-500">{managerEffectiveMode ? 'Movimentações agrupadas por compra. Reembolsos e vendas recebidas em partes aparecem pela data e valor de cada recebimento; pagamentos auxiliares da fatura são excluídos. Despesas de Pix/boleto pagas com cartão usam a data da compra.' : 'Agrupamento por ID da compra. Os indicadores somam os lançamentos que passaram pelos filtros; pagamentos auxiliares da fatura não são duplicados.'}</p>

          {managerGroups.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">Nenhum lançamento encontrado com estes filtros.</div>
          ) : (
            <div className="space-y-3">
              {managerGroups.map((group: any) => {
                const expanded = expandedManagerGroups.includes(group.id);
                const isIncome = group.type === 'income';
                const groupStatusColor = group.statusLabel === 'Pago' ? 'text-emerald-700 dark:text-emerald-300' : group.statusLabel === 'Parcial' ? 'text-amber-700 dark:text-amber-300' : 'text-gray-600 dark:text-gray-300';
                return (
                  <section key={group.id} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
                    <button type="button" onClick={() => toggleManagerGroup(group.id)} aria-expanded={expanded} className="flex w-full flex-wrap items-center justify-between gap-3 p-3 text-left hover:bg-gray-50 dark:hover:bg-gray-700/40">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-[10px] font-bold uppercase ${isIncome ? 'text-emerald-700 dark:text-emerald-300' : 'text-blue-700 dark:text-blue-300'}`}>{isIncome ? 'Receita' : 'Despesa'}</span>
                          <span className={`text-[10px] font-semibold ${groupStatusColor}`}>{group.statusLabel}</span>
                          {group.transactions.length > 1 && <span className="text-[10px] text-gray-400 dark:text-gray-500">{group.transactions.length} lançamentos</span>}
                        </div>
                        <p className="mt-1 truncate text-sm font-bold text-gray-800 dark:text-gray-100">{group.title}</p>
                        <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">{group.category} • {group.method} • {group.sortDateLabel}: {formatLocalDate(group.sortDate)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-sm font-bold text-gray-900 dark:text-gray-100">R$ {formatBRL(group.totalAmount)}</p>
                          {!isIncome && group.ownAmount !== group.totalAmount && <p className="text-[10px] text-blue-700 dark:text-blue-300">Sua parte: R$ {formatBRL(group.ownAmount)}</p>}
                        </div>
                        <span className="text-gray-400">{expanded ? '⌃' : '⌄'}</span>
                      </div>
                    </button>
                    {expanded && (
                      <div className="space-y-2 border-t border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30">
                        {group.transactions.map((tx: any) => (
                          <div key={tx.id} className="rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                            <div className="flex flex-wrap justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-gray-800 dark:text-gray-100">{tx.desc || 'Lançamento'}</p>
                                <p className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">{tx.effectiveMovement ? `Efetivado/recebido: ${formatLocalDate(tx.effectiveDate)}` : `Compra: ${formatLocalDate(tx.purchaseDate || tx.date)} • Lançamento/fatura: ${formatLocalDate(tx.date || tx.purchaseDate)}`}</p>
                                <p className="mt-0.5 text-[10px] text-gray-500 dark:text-gray-400">{tx.category || 'Sem categoria'} • {tx.method || 'Pix/Conta'}</p>
                              </div>
                              <div className="text-right text-[11px]">
                                <p className="font-bold text-gray-800 dark:text-gray-100">R$ {formatBRL(tx.totalAmount)}</p>
                                {!isIncome && <p className="text-blue-700 dark:text-blue-300">Sua parte: R$ {formatBRL(tx.myAmount)}</p>}
                                <p className={tx.status === 'paid' ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>{tx.status === 'paid' ? 'Pago / recebido' : 'Pendente'}</p>
                              </div>
                            </div>
                            {tx.type === 'expense' && (parseFloat(tx.myAmount) || 0) > 0 && (
                              <p className="mt-2 border-t border-gray-100 pt-2 text-[10px] text-gray-600 dark:border-gray-700 dark:text-gray-300">Sua parte: R$ {formatBRL(tx.myAmount)} • {(tx.myPaid || tx.status === 'paid') ? 'Pago' : 'Pendente'}</p>
                            )}
                            {(tx.splits || []).length > 0 && (
                              <div className="mt-2 space-y-1 border-t border-gray-100 pt-2 dark:border-gray-700">
                                {(tx.splits || []).map((split: any, index: number) => {
                                  const splitStatus = split.isSaleReceivable ? (split.paid ? 'Recebido' : 'A receber') : (split.paid ? 'Pago' : 'Pendente');
                                  return <div key={`${tx.id}-split-${index}`} className="flex justify-between gap-2 text-[10px] text-gray-600 dark:text-gray-300"><span className="truncate">{split.name || 'Pessoa não informada'}</span><span className="shrink-0">R$ {formatBRL(split.amount)} • {splitStatus}{split.paid && split.receivedDate ? ' • Recebido em ' + formatLocalDate(split.receivedDate) : ''}</span></div>;
                                })}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="animate-fadeIn pb-8">
        {historySubnav}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Faturas e Lançamentos</h2>
          <button type="button" onClick={() => setInvoiceSortDirection(direction => direction === 'asc' ? 'desc' : 'asc')} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">{invoiceSortDirection === 'asc' ? <Icons.ChevronUp size={15} /> : <Icons.ChevronDown size={15} />}<span>{invoiceSortDirection === 'asc' ? 'Mais antigas' : 'Mais recentes'}</span></button>
          <button type="button" onClick={handleExportFilteredInvoices} disabled={!invoicesArray.some((invoice: any) => invoice.transactions?.length)} title="Baixar CSV dos lançamentos exibidos" className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"><Icons.Download size={14} /> CSV</button>
          <button type="button" onClick={handleExportFilteredInvoicesToSheets} disabled={!invoicesArray.some((invoice: any) => invoice.transactions?.length) || isExportingInvoicesToSheets} title="Criar uma planilha no Google Sheets com os lançamentos exibidos" className="inline-flex items-center gap-1 rounded-lg border border-green-200 bg-white px-2.5 py-1.5 text-xs font-medium text-green-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-green-900 dark:bg-gray-800 dark:text-green-300">{isExportingInvoicesToSheets ? 'Criando planilha...' : 'Google Sheets'}</button>
          {invoiceExportSheetUrl && <a href={invoiceExportSheetUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-medium text-green-700 dark:bg-green-900/30 dark:text-green-300">Abrir planilha</a>}
          {invoiceExportError && <span role="alert" className="text-xs text-red-600 dark:text-red-400">{invoiceExportError}</span>}
          <button type="button" onClick={() => setFiltersExpanded(open => !open)} aria-expanded={filtersExpanded} className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"><Icons.Filter size={14} /> Filtros</button>
          {(filtersHistDraft.month !== 'all' || filtersHistDraft.exactDate !== '' || filtersHistDraft.dateBasis !== 'invoice' || filtersHistDraft.dateMode !== 'month' || filtersHistDraft.type !== 'all' || filtersHistDraft.person !== 'all' || filtersHistDraft.methodId !== 'all' || !filtersHistDraft.unpaidOnly || filtersHistDraft.description !== '' || filtersHist.month !== 'all' || filtersHist.exactDate !== '' || filtersHist.dateBasis !== 'invoice' || filtersHist.dateMode !== 'month' || filtersHist.type !== 'all' || filtersHist.person !== 'all' || filtersHist.methodId !== 'all' || !filtersHist.unpaidOnly || filtersHist.description !== '') && (
            <button onClick={() => { const reset = { dateBasis: 'invoice', dateMode: 'month', month: 'all', exactDate: '', type: 'all', person: 'all', methodId: 'all', unpaidOnly: true, description: '' }; setFiltersHist(reset); setFiltersHistDraft(reset); }} className="text-xs text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-3 py-1.5 rounded-lg font-medium transition-colors">Limpar Filtros</button>
          )}
        </div>
        
        <div className="mb-3 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs dark:border-blue-900/60 dark:bg-blue-950/30">
          <p className="font-semibold text-blue-900 dark:text-blue-200">
            Filtro aplicado aos resultados: {filtersHist.dateMode === 'day' ? ((filtersHist.dateBasis === 'purchase' ? 'Data da compra' : 'Data da fatura') + ' • ' + (filtersHist.exactDate ? formatLocalDate(filtersHist.exactDate) : 'Todos os dias')) : ((filtersHist.dateBasis === 'purchase' ? 'Data da compra' : 'Mês da fatura') + ' • ' + (filtersHist.month === 'all' ? 'Todos os meses' : filtersHist.month))}
          </p>
          {(filtersHist.dateBasis !== filtersHistDraft.dateBasis || filtersHist.dateMode !== filtersHistDraft.dateMode || filtersHist.month !== filtersHistDraft.month || filtersHist.exactDate !== filtersHistDraft.exactDate) && (
            <p className="mt-1 text-blue-700 dark:text-blue-300">
              Seleção atual ainda não aplicada: {filtersHistDraft.dateMode === 'day' ? ((filtersHistDraft.dateBasis === 'purchase' ? 'Data da compra' : 'Data da fatura') + ' • ' + (filtersHistDraft.exactDate ? formatLocalDate(filtersHistDraft.exactDate) : 'Todos os dias')) : ((filtersHistDraft.dateBasis === 'purchase' ? 'Data da compra' : 'Mês da fatura') + ' • ' + (filtersHistDraft.month === 'all' ? 'Todos os meses' : filtersHistDraft.month))}. Clique em “Aplicar” para atualizar a lista.
            </p>
          )}
        </div>
        {filtersExpanded && <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Data considerada</label>
            <select value={filterDateBasis} onChange={e => setFilterDateBasis(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="invoice">Mês da fatura</option>
              <option value="purchase">Data da compra</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Filtrar por</label>
            <select value={filterDateMode} onChange={e => setFilterDateMode(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="month">Mês</option>
              <option value="day">Dia exato</option>
            </select>
          </div>
          {filterDateMode === 'day' ? (
            <div>
              <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Data exata</label>
              <input type="date" value={filterExactDate} onChange={e => setFilterExactDate(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">{filterDateBasis === 'purchase' ? 'Mês da compra' : 'Mês da fatura'}</label>
              <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="all">Todos os Meses</option>
                {availableMonths.map(month => {
                    if (!month) return null;
                    const [y, m] = (month as string).split('-');
                    return <option key={month as string} value={month as string}>{`${m}/${y}`}</option>
                })}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Tipo</label>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">Todos</option>
              <option value="income">Receitas (+)</option>
              <option value="expense">Despesas (-)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Envolvidos</label>
            <select value={filterPerson} onChange={(e) => setFilterPerson(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">Todos</option>
              <option value="__mine__">Apenas Eu</option>
              {availablePersons.map(name => <option key={name as string} value={name as string}>{name as string}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Cartão/Conta</label>
            <select value={filterMethodId} onChange={e => setFilterMethodId(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">Todos</option>
              {availableMethods.map(([id, name]: any) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">Descrição</label>
            <input type="search" value={filtersHistDraft.description} onChange={e => setFiltersHistDraft(prev => ({ ...prev, description: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setFiltersHist(filtersHistDraftRef.current); } }} placeholder="Buscar: Tablet, Mercado..." className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-100 py-2 px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <label className="flex items-center gap-2 self-end rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
            <input type="checkbox" checked={filtersHistDraft.unpaidOnly} onChange={e => setFiltersHistDraft(prev => ({ ...prev, unpaidOnly: e.target.checked }))} className="h-4 w-4 rounded text-blue-600 focus:ring-blue-500" />
            Mostrar apenas faturas não pagas
          </label>
          <div className="col-span-full flex justify-end">
            <button type="button" onClick={() => setFiltersHist(filtersHistDraft)} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700">Aplicar</button>
          </div>
        </div>}

        {isLoading ? (
          <p className="text-center text-gray-500 dark:text-gray-400">Sincronizando...</p>
        ) : (
          <div className="space-y-6">
            {invoicesArray.length === 0 ? (
               <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 text-center text-gray-500 dark:text-gray-400">Nenhum lançamento encontrado para estes filtros.</div>
            ) : (
              invoicesArray.map((invoice: any) => {
                const cashbackPct = invoice.card ? parseFloat(invoice.card.cashbackPct) || 0 : 0;
                const invoiceVisibleAmount = filtersHist.person === '__mine__' ? invoice.myAmount : invoice.totalAmount;
                const cashbackAmount = (invoiceVisibleAmount * (cashbackPct / 100));

                return (
                  <div key={invoice.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
                    <div className={`p-4 border-b ${invoice.isFullyPaid ? 'bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800' : 'bg-gray-50 dark:bg-gray-700/50 border-gray-200 dark:border-gray-700'} flex justify-between items-center`}>
                      <div>
                        <h3 className="font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
                          {invoice.methodName} 
                          {invoice.isFullyPaid && <span className="text-[10px] bg-green-200 dark:bg-green-800/50 text-green-800 dark:text-green-300 px-2 py-0.5 rounded-full">PAGA</span>}
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Vencimento: {invoice.dateLabel}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg text-gray-800 dark:text-gray-100">R$ {formatBRL(invoiceVisibleAmount)}</p>
                        {cashbackAmount > 0 && (
                          <p className="text-xs text-green-600 dark:text-green-400 font-medium">+ R$ {formatBRL(cashbackAmount)} de Cashback</p>
                        )}
                      </div>
                    </div>

                    <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                      {invoice.transactions.map((tx: any) => (
                        <li key={tx.id} className={`p-4 relative group hover:bg-gray-50 dark:hover:bg-gray-700/30 ${tx.type === 'income' ? 'bg-emerald-50/20 dark:bg-emerald-900/10' : ''} ${tx.status === 'paid' ? 'opacity-60' : ''}`}>
                          <div className="flex justify-between items-start pr-24">
                            <div>
                              <p className={`font-medium text-sm ${tx.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-gray-800 dark:text-gray-200'} ${tx.status === 'paid' ? 'line-through text-opacity-70' : ''}`}>
                                {tx.type === 'income' && <span className="font-bold mr-1">+</span>}
                                {tx.desc}
                              </p>
                              <p className="text-[10px] text-gray-400 dark:text-gray-500">
                                {tx.type === 'income' ? 'Recebido em: ' : 'Compra: '} 
                                {tx.purchaseDate ? formatLocalDate(tx.purchaseDate) : tx.date ? parseLocalDate(tx.date).toLocaleDateString('pt-BR') : '-'}
                              </p>
                              {tx.buyerName && <p className="text-[10px] text-gray-500 dark:text-gray-400">Comprador: {tx.buyerName}</p>}
                              {tx.status === 'paid' && tx.paymentDate && (
                                <p className="text-[10px] text-green-600 dark:text-green-400">Efetivado em: {new Date(`${tx.paymentDate}T12:00:00`).toLocaleDateString('pt-BR')}{tx.settlementCardId ? ` • via ${cards.find((card: any) => card.id === tx.settlementCardId)?.name || 'cartão de crédito'}` : ''}</p>
                              )}
                            </div>
                            <div className="text-right">
                              <p className={`text-sm ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-gray-800 dark:text-gray-200'}`}>
                                R$ {formatBRL(filtersHist.person === '__mine__' ? tx.myAmount : tx.totalAmount)}
                              </p>
                              {filtersHist.person !== '__mine__' && tx.type !== 'income' && tx.myAmount !== tx.totalAmount && (
                                <p className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">Sua parte: R$ {formatBRL(tx.myAmount)}</p>
                              )}
                            </div>
                          </div>
                          
                          {(tx.splits?.length > 0 || (tx.type !== 'income' && (parseFloat(tx.myAmount) || 0) > 0)) && (
                            <div className="mt-2 bg-blue-50/50 dark:bg-blue-900/20 rounded p-1.5 text-[10px]">
                              {tx.type !== 'income' && (parseFloat(tx.myAmount) || 0) > 0 && (
                                <div className="flex justify-between text-gray-500 dark:text-gray-400 border-b border-blue-100 dark:border-blue-800 pb-1 mb-1">
                                  <span>Minha parte</span>
                                  <span className="flex items-center gap-2">
                                    R$ {formatBRL(tx.myAmount)}
                                    <b className={tx.myPaid ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}>{tx.myPaid ? 'Pago' : 'Pendente'}</b>
                                  </span>
                                </div>
                              )}
                              {tx.splits?.map((s: any, i: number) => (
                                <div key={i} className="flex justify-between text-gray-500 dark:text-gray-400">
                                  <span>{s.name}</span>
                                  <span className="flex items-center gap-2">
                                    R$ {formatBRL(s.amount)}
                                    <b className={s.paid ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}>{s.paid ? 'Pago' : 'Pendente'}</b>
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          
                          <div className="absolute top-2 right-2 flex items-center gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 bg-white/90 dark:bg-gray-800/90 p-1 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
                            <button onClick={() => handleToggleStatus(tx)} disabled={Boolean(tx.isSaleReceivable || (tx.splits || []).some((split: any) => split?.isSaleReceivable))} title={tx.isSaleReceivable || (tx.splits || []).some((split: any) => split?.isSaleReceivable) ? 'Registre os pagamentos dos compradores pela aba Cobrar' : 'Marcar como Efetivado/Pendente'} className={`p-1.5 rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${tx.status === 'paid' ? 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30' : 'text-gray-400 dark:text-gray-500 hover:text-green-600 dark:hover:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/30'}`}>
                              <Icons.CheckCircle size={16} />
                            </button>
                            <button onClick={() => openEditModal(tx)} disabled={tx.status === 'paid'} title="Editar Lançamento (Apenas Pendentes)" className="p-1.5 text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-md disabled:opacity-30 disabled:hover:bg-transparent">
                              <Icons.Edit size={16} />
                            </button>
                            <button onClick={() => handleDeleteDoc(tx.id)} title="Excluir" className="p-1.5 text-red-400 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md">
                              <Icons.Trash size={16} />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {!invoice.isFullyPaid && invoice.card && (invoice.card.limit || 0) > 0 && (
                      <div className="p-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-100 dark:border-gray-700">
                        <button onClick={() => handlePayInvoice(invoice)} className="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg text-sm font-medium transition-colors">
                          Marcar Fatura como Paga (Liberar Limite)
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {payingInvoice && createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/60 p-4 dark:bg-black/80 animate-fadeIn">
            <div role="dialog" aria-modal="true" className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-3xl border border-gray-100 bg-white p-6 shadow-xl dark:border-gray-700 dark:bg-gray-800 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Pagar fatura</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{payingInvoice.methodName} • {payingInvoice.dateLabel}</p>
              </div>
              <form onSubmit={handleConfirmPayInvoice} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Conta bancária usada para pagar</label>
                  <select value={invoicePaymentAccountId} onChange={e => setInvoicePaymentAccountId(e.target.value)} required className="w-full p-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg">
                    <option value="">Selecione uma conta</option>
                    {bankAccounts.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Data do pagamento</label>
                  <input type="date" value={invoicePaymentDate} onChange={e => setInvoicePaymentDate(e.target.value)} className="w-full p-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg" required />
                </div>
                <label className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input type="checkbox" checked={markThirdPartiesReceived} onChange={e => setMarkThirdPartiesReceived(e.target.checked)} className="mt-0.5 text-blue-600 rounded" />
                  <span>Também marcar todos os valores de terceiros desta fatura como recebidos.</span>
                </label>
                {markThirdPartiesReceived && (
                  <>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Conta onde os valores de terceiros foram recebidos</label>
                    <select required value={invoiceReceivedAccountId} onChange={e => setInvoiceReceivedAccountId(e.target.value)} className="w-full p-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg">
                      <option value="">Selecione uma conta</option>
                      {bankAccounts.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Data em que os valores foram recebidos</label>
                    <input type="date" required value={thirdPartyReceivedDate} onChange={e => setThirdPartyReceivedDate(e.target.value)} className="w-full p-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 rounded-lg" />
                  </div>
                  </>
                )}
                <p className="text-xs text-gray-500 dark:text-gray-400">Quando marcar recebimentos, escolha também a conta e a data em que os valores entraram. A conta pode ser diferente da usada para pagar a fatura.</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setPayingInvoice(null)} className="flex-1 py-2 text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg font-medium">Cancelar</button>
                  <button type="submit" disabled={isPayingInvoice} className="flex-1 py-2 text-white bg-green-600 hover:bg-green-700 rounded-lg font-medium disabled:opacity-50">
                    {isPayingInvoice ? 'Salvando...' : 'Confirmar pagamento'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        {settlementTx && createPortal(
          <div className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10000] overflow-hidden p-2 sm:p-4 animate-fadeIn">
            <div className="h-full overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
            <form onSubmit={handleConfirmSettlement} role="dialog" aria-modal="true" className="w-full max-w-sm max-h-full my-auto overflow-y-auto overscroll-contain space-y-4 rounded-2xl bg-white p-5 shadow-2xl dark:bg-gray-800">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-800 dark:text-gray-100">{settlementTx.type === 'income' ? 'Efetivar receita' : 'Efetivar despesa'}</h3>
                <button type="button" onClick={() => setSettlementTx(null)} className="px-2 py-1 font-bold text-gray-400">✕</button>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-300">{settlementTx.desc}</p>
              {settlementTx.type === 'expense' && !settlementTx.isCardPaymentEntry && !settlementTx.isCardPaidExpense && !creditCards.some((card: any) => card.id === settlementTx.methodId) && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Forma de efetivação</label>
                    <select value={settlementPaymentMode} onChange={e => setSettlementPaymentMode(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                      <option value="account">Conta bancária</option>
                      <option value="credit-card">Pix/Boleto pago com cartão de crédito</option>
                    </select>
                  </div>
                  {settlementPaymentMode === 'credit-card' ? (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Cartão de crédito</label>
                      <select required value={settlementCreditCardId} onChange={e => setSettlementCreditCardId(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                        <option value="">Selecione um cartão</option>
                        {creditCards.map((card: any) => <option key={card.id} value={card.id}>{card.name}</option>)}
                      </select>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">A despesa será efetivada agora; o lançamento entrará na fatura do cartão.</p>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Conta bancária</label>
                      <select required value={settlementAccountId} onChange={e => setSettlementAccountId(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                        <option value="">Selecione uma conta</option>
                        {bankAccounts.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
                      </select>
                    </div>
                  )}
                </>
              )}
              {settlementTx.type === 'income' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Conta bancária</label>
                  <select required value={settlementAccountId} onChange={e => setSettlementAccountId(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                    <option value="">Selecione uma conta</option>
                    {bankAccounts.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
                  </select>
                </div>
              )}
              {settlementTx.type === 'expense' && (settlementTx.isCardPaymentEntry || settlementTx.isCardPaidExpense || creditCards.some((card: any) => card.id === settlementTx.methodId)) && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Conta bancária</label>
                  <select required value={settlementAccountId} onChange={e => setSettlementAccountId(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                    <option value="">Selecione uma conta</option>
                    {bankAccounts.map((account: any) => <option key={account.id} value={account.id}>{account.name}{account.isDefaultAccount ? ' (Padrão)' : ''}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Data da efetivação</label>
                <input type="date" required value={settlementDate} onChange={e => setSettlementDate(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white p-2 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSettlementTx(null)} className="flex-1 rounded-lg bg-gray-100 py-2 font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">Cancelar</button>
                <button type="submit" className="flex-1 rounded-lg bg-green-600 py-2 font-medium text-white">Confirmar</button>
              </div>
            </form>
            </div>
          </div>,
          document.body
        )}

        {editingTx && createPortal(
          <div className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[9999] overflow-hidden p-2 sm:p-4 animate-fadeIn">
            <div className="h-full overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
              <div role="dialog" aria-modal="true" className="bg-white dark:bg-gray-800 rounded-3xl p-5 sm:p-6 w-full max-w-2xl max-h-full my-auto overflow-y-auto overscroll-contain shadow-xl space-y-4 border border-gray-100 dark:border-gray-700">
                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Editar Lançamento</h3>
                <form onSubmit={handleSaveEdit} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Descrição</label>
                      <input type="text" value={editForm.desc} onChange={e => setEditForm({ ...editForm, desc: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" required />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Categoria</label>
                      <select value={editForm.category} onChange={e => setEditForm({ ...editForm, category: e.target.value, subcategory: '' })} className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                        <option value="">Sem categoria</option>
                        {categoryOptions.map((category: any) => <option key={category.id || category.name} value={category.name}>{category.name}{category.systemKey === 'sales' ? ' • Categoria especial de vendas' : ''}</option>)}
                      </select>
                      {editSubcategoryOptions.length > 0 && <select value={editForm.subcategory || ''} onChange={e => setEditForm({ ...editForm, subcategory: e.target.value })} className="mt-2 w-full rounded-lg border border-gray-300 bg-white p-2.5 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                        <option value="">Sem subcategoria</option>
                        {editSubcategoryOptions.map((subcategory: any) => <option key={subcategory.id} value={subcategory.name}>{subcategory.name}</option>)}
                      </select>}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Valor Total (R$)</label>
                      <div className="flex gap-2">
                        <input type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} value={editForm.totalAmount} onChange={e => setEditForm({ ...editForm, totalAmount: formatCurrencyEntry(e.target.value, currencyMaskEnabled) })} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white p-2.5 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" required />
                        <button type="button" onClick={() => setEditCalcTarget({ type: 'total' })} aria-label="Abrir calculadora para o valor total" title="Calculadora" className="rounded-lg border border-gray-300 bg-gray-100 px-3 text-xl text-gray-700 hover:bg-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600">🧮</button>
                      </div>
                    </div>
                    {updateScope === 'single' && (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Data</label>
                        <input type="date" value={editForm.date} onChange={e => setEditForm({ ...editForm, date: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" required />
                      </div>
                    )}
                    {editingTx.type === 'expense' && !editingTx.isCardPaidExpense && !editingTx.isCardPaymentEntry && (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Forma de Pagamento / Conta</label>
                        <select value={editForm.methodId || 'pix'} onChange={e => setEditForm({ ...editForm, methodId: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100">
                          <option value="pix">Pix / Débito / Dinheiro</option>
                          <optgroup label="Minhas Contas e Cartões">
                            {cards.filter((card: any) => !card.archived || card.id === editingTx.methodId).map((card: any) => <option key={card.id} value={card.id}>{card.name}{card.archived ? ' (Arquivado)' : ''}</option>)}
                          </optgroup>
                        </select>
                      </div>
                    )}
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Observação (opcional)</label>
                      <input type="text" value={editForm.observation} onChange={e => setEditForm({ ...editForm, observation: e.target.value })} placeholder="Detalhes adicionais" className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                    </div>
                  </div>

                  {editingTx.type === 'expense' && personSettlementEnabled && (
                    <section className="mb-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-800/50 dark:bg-indigo-900/20">
                      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100"><input type="checkbox" checked={Boolean(editForm.isPersonSettlement)} onChange={event => setEditForm((previous: any) => ({ ...previous, isPersonSettlement: event.target.checked }))} className="h-4 w-4 rounded text-indigo-600" /> Incluir em acerto com pessoa ou instituição</label>
                      {editForm.isPersonSettlement && <div className="mt-3"><label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">Pessoa ou instituição</label><input required list="edit-settlement-person-options" value={editForm.settlementPerson || ''} onChange={event => setEditForm((previous: any) => ({ ...previous, settlementPerson: event.target.value }))} className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" /><datalist id="edit-settlement-person-options">{allSettlementPeople.map(name => <option key={name} value={name} />)}</datalist></div>}
                    </section>
                  )}
                  {editingTx.type === 'expense' && (
                    <section className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-800/50 dark:bg-blue-900/20">
                      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100">
                        <input type="checkbox" checked={editHasSplits} onChange={e => {
                          const enabled = e.target.checked;
                          setEditHasSplits(enabled);
                          if (enabled && !editSplits.length) setEditSplits([{ name: '', amount: 0, displayAmount: '', paid: false }]);
                        }} className="h-4 w-4 rounded text-blue-600" />
                        Dividir esta despesa com outras pessoas
                      </label>
                      {editHasSplits && (
                        <div className="space-y-3">
                          <datalist id="edit-split-names-suggestions">
                            {allSplitNames.map(name => <option key={name} value={name} />)}
                          </datalist>
                          {editSplits.map((split, index) => (
                            <div key={index} className="rounded-lg border border-blue-100 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                              <div className="flex flex-col gap-2 sm:flex-row">
                                <input type="text" value={split.name || ''} onChange={e => handleEditSplitChange(index, 'name', e.target.value)} placeholder="Nome da pessoa" list="edit-split-names-suggestions" className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                                <div className="flex min-w-0 flex-1 gap-1">
                                  <input type="text" inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} value={split.displayAmount || ''} onChange={e => handleEditSplitChange(index, 'displayAmount', e.target.value)} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} aria-label={"Valor de " + (split.name || "terceiro")} className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                                  <button type="button" onClick={() => setEditCalcTarget({ type: 'split', index })} aria-label={"Abrir calculadora para a divisão " + (index + 1)} title="Calculadora" className="rounded-lg border border-gray-300 bg-gray-100 px-2 text-lg text-gray-700 hover:bg-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600">🧮</button>
                                </div>
                                <button type="button" onClick={() => setEditSplits(previous => previous.filter((_, i) => i !== index))} aria-label="Remover pessoa" className="rounded-lg px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30">Remover</button>
                              </div>
                              <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                                <input type="checkbox" checked={Boolean(split.paid)} onChange={e => handleEditSplitChange(index, 'paid', e.target.checked)} className="h-4 w-4 rounded text-blue-600" />
                                Esta pessoa já pagou sua parte
                              </label>
                            </div>
                          ))}
                          <button type="button" onClick={() => setEditSplits(previous => [...previous, { name: '', amount: 0, displayAmount: '', paid: false }])} className="text-sm font-medium text-blue-700 dark:text-blue-300">+ Adicionar pessoa</button>
                          <div className="flex justify-between border-t border-blue-200 pt-3 text-sm dark:border-blue-800">
                            <span className="text-gray-600 dark:text-gray-300">Parte de terceiros</span>
                            <strong className="text-gray-800 dark:text-gray-100">R$ {formatBRL(editSplits.reduce((sum: number, split: any) => sum + (parseCurrencyToNumber(split.displayAmount, currencyMaskEnabled) || 0), 0))}</strong>
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {editingTx.type === 'income' && isSalesCategory(categories.find((item: any) => item.type === 'income' && item.name === editForm.category) || (editingTx.categorySystemKey === 'sales' && editForm.category === editingTx.category ? editingTx : editForm.category)) && (
                    <section className="space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 dark:border-emerald-800/50 dark:bg-emerald-900/20">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-gray-800 dark:text-gray-100">Compradores</h4>
                          <p className="text-xs text-gray-500 dark:text-gray-400">Confira os valores para que a soma corresponda ao valor total da venda.</p>
                        </div>
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-700 dark:text-gray-300">
                          <input type="checkbox" checked={editSaleAutoSplit} onChange={e => setEditSaleAutoSplit(e.target.checked)} className="h-4 w-4 rounded text-emerald-600" />
                          Dividir igualmente
                        </label>
                      </div>
                      <datalist id="edit-sale-buyer-names-suggestions">
                        {allBuyerNames.map(name => <option key={name} value={name} />)}
                      </datalist>
                      {editSaleBuyers.map((buyer, index) => (
                        <div key={index} className="rounded-lg border border-emerald-100 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input type="text" required value={buyer.name || ''} onChange={e => handleEditBuyerChange(index, 'name', e.target.value)} placeholder={"Comprador " + (index + 1)} list="edit-sale-buyer-names-suggestions" className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                            <div className="flex min-w-0 flex-1 gap-1">
                              <input type="text" required inputMode={currencyMaskEnabled ? 'numeric' : 'decimal'} value={buyer.displayAmount || ''} onChange={e => handleEditBuyerChange(index, 'displayAmount', e.target.value)} placeholder={currencyMaskEnabled ? 'R$ 0,00' : '0,00'} aria-label={"Valor do comprador " + (index + 1)} className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                              <button type="button" onClick={() => setEditCalcTarget({ type: 'buyer', index })} aria-label={"Abrir calculadora para o comprador " + (index + 1)} title="Calculadora" className="rounded-lg border border-gray-300 bg-gray-100 px-2 text-lg text-gray-700 hover:bg-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600">🧮</button>
                            </div>
                            {editSaleBuyers.length > 1 && <button type="button" onClick={() => setEditSaleBuyers(previous => previous.filter((_, i) => i !== index))} aria-label="Remover comprador" className="rounded-lg px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30">Remover</button>}
                          </div>
                          {(editingTx.isSaleReceivable || editSplits.some((item: any) => item.isSaleReceivable)) && (
                            <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                              <input type="checkbox" checked={Boolean(buyer.paid)} onChange={e => handleEditBuyerChange(index, 'paid', e.target.checked)} className="h-4 w-4 rounded text-emerald-600" />
                              Este comprador já pagou
                            </label>
                          )}
                        </div>
                      ))}
                      <button type="button" onClick={addEditSaleBuyer} className="text-sm font-medium text-emerald-700 dark:text-emerald-300">+ Adicionar comprador</button>
                      <div className="flex justify-between border-t border-emerald-200 pt-3 text-sm dark:border-emerald-800">
                        <span className="text-gray-600 dark:text-gray-300">Total informado pelos compradores</span>
                        <strong className="text-gray-800 dark:text-gray-100">R$ {formatBRL(editSaleBuyers.reduce((sum: number, buyer: any) => sum + (parseCurrencyToNumber(buyer.displayAmount, currencyMaskEnabled) || 0), 0))}</strong>
                      </div>
                    </section>
                  )}

                  {editError && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{editError}</div>}

                  {editingTx.groupId && transactions.filter((tx: any) => tx.groupId === editingTx.groupId).length > 1 && (
                    <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/30">
                      <label className="mb-2 block text-xs font-bold text-blue-800 dark:text-blue-300">Este lançamento faz parte de um grupo. Deseja alterar:</label>
                      <div className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
                        <label className="flex cursor-pointer items-center gap-2">
                          <input type="radio" value="single" checked={updateScope === 'single'} onChange={() => setUpdateScope('single')} className="text-blue-600" />
                          Apenas este lançamento
                        </label>
                        <label className="flex cursor-pointer items-center gap-2">
                          <input type="radio" value="future" checked={updateScope === 'future'} onChange={() => setUpdateScope('future')} className="text-blue-600" />
                          Este e os próximos lançamentos pendentes
                        </label>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <button type="button" onClick={() => setEditingTx(null)} className="flex-1 rounded-lg bg-gray-100 py-2.5 font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">Cancelar</button>
                    <button type="submit" disabled={isUpdating} className="flex-1 rounded-lg bg-blue-600 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                      {isUpdating ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>,
          document.body
        )}
        <CalculatorModal
          isOpen={editCalcTarget !== null}
          onClose={() => setEditCalcTarget(null)}
          onApply={(value) => {
            const formatted = formatCurrencyValueForEntry(value, currencyMaskEnabled);
            if (editCalcTarget?.type === 'total') {
              setEditForm(previous => ({ ...previous, totalAmount: formatted }));
            } else if (editCalcTarget?.type === 'split') {
              handleEditSplitChange(editCalcTarget.index, 'displayAmount', formatted);
            } else if (editCalcTarget?.type === 'buyer') {
              handleEditBuyerChange(editCalcTarget.index, 'displayAmount', formatted);
            }
          }}
        />
      </div>
    );
  };

  const CategoriesTab = () => {
    const [categoryType, setCategoryType] = useState('expense');
    const [categoryName, setCategoryName] = useState('');
    const [selectedParentCategoryId, setSelectedParentCategoryId] = useState('');
    const [editingCategory, setEditingCategory] = useState<any>(null);
    const [showArchivedCategories, setShowArchivedCategories] = useState(false);
    const [categoryMessage, setCategoryMessage] = useState('');
    const [categoryBusy, setCategoryBusy] = useState(false);

    const categoryUsageCount = (category: any) => transactions.filter((tx: any) => tx.categoryId === category.id || tx.parentCategoryId === category.id || (!tx.categoryId && tx.category === category.name)).length;
    const resetCategoryForm = () => { setEditingCategory(null); setCategoryName(''); setCategoryType('expense'); setSelectedParentCategoryId(''); setCategoryMessage(''); };
    const saveCategory = async (event: any) => {
      event.preventDefault();
      const name = categoryName.trim();
      if (!user || !name) return;
      const type = editingCategory?.type || categoryType;
      const parentCategoryId = String(editingCategory?.parentCategoryId || selectedParentCategoryId || '');
      const parentCategory = categories.find((item: any) => item.id === parentCategoryId) || null;
      if (parentCategoryId && (!parentCategory || parentCategory.type !== type || parentCategory.parentCategoryId || parentCategory.systemKey === 'sales')) {
        setCategoryMessage('Escolha uma categoria principal válida. Vendas não aceita subcategorias.');
        return;
      }
      const duplicate = categories.some((item: any) => item.type === type && String(item.parentCategoryId || '') === parentCategoryId && normalizeCategoryName(item.name) === normalizeCategoryName(name) && item.id !== editingCategory?.id);
      if (duplicate) { setCategoryMessage('Já existe uma categoria com esse nome neste nível.'); return; }
      setCategoryBusy(true); setCategoryMessage('');
      try {
        if (editingCategory) {
          const affected = transactions.filter((tx: any) => tx.categoryId === editingCategory.id || (!editingCategory.parentCategoryId && tx.parentCategoryId === editingCategory.id) || (!tx.categoryId && tx.category === editingCategory.name));
          if (affected.length && name !== editingCategory.name && !window.confirm(`A alteração atualizará a categoria em ${affected.length} lançamento(s). Deseja continuar?`)) return;
          for (let start = 0; start < affected.length; start += 400) {
            const batch = writeBatch(db);
            affected.slice(start, start + 400).forEach((tx: any) => {
              const isDirectCategory = tx.categoryId === editingCategory.id || (!tx.categoryId && tx.category === editingCategory.name);
              const changes: any = {};
              if (isDirectCategory) {
                changes.category = name;
                changes.categoryId = editingCategory.id;
                changes.categorySystemKey = editingCategory.systemKey || '';
                changes.parentCategoryId = parentCategoryId || editingCategory.id;
                changes.parentCategory = parentCategory?.name || name;
                changes.subcategory = parentCategoryId ? name : '';
              }
              if (!editingCategory.parentCategoryId && tx.parentCategoryId === editingCategory.id) {
                changes.parentCategory = name;
                changes.parentCategoryId = editingCategory.id;
              }
              batch.update(doc(db, 'users', user.uid, 'transactions', tx.id), changes);
            });
            await batch.commit();
          }
          await updateDoc(doc(db, 'users', user.uid, 'categories', editingCategory.id), { name, updatedAt: new Date().toISOString() });
          setCategoryMessage(`Categoria alterada. ${affected.length} lançamento(s) atualizado(s).`);
        } else {
          const ref = doc(collection(db, 'users', user.uid, 'categories'));
          await setDoc(ref, { type, name, parentCategoryId, archived: false, createdAt: new Date().toISOString() });
          setCategoryMessage(parentCategoryId ? 'Subcategoria cadastrada.' : 'Categoria cadastrada.');
        }
        resetCategoryForm();
      } catch (error) { console.error('Erro ao salvar categoria', error); setCategoryMessage('Não foi possível salvar a categoria. Tente novamente.'); }
      finally { setCategoryBusy(false); }
    };
    const toggleCategoryArchive = async (category: any) => {
      if (!user) return;
      if (category.systemKey === 'sales') { setCategoryMessage('A categoria especial de vendas não pode ser arquivada.'); return; }
      const activeChildren = categories.filter((item: any) => item.parentCategoryId === category.id && !item.archived);
      if (!category.parentCategoryId && !category.archived && activeChildren.length) {
        setCategoryMessage('Arquive primeiro as subcategorias ativas antes de arquivar esta categoria.');
        return;
      }
      const usage = categoryUsageCount(category);
      if (!category.archived && usage && !window.confirm(`A categoria será arquivada e continuará nos ${usage} lançamento(s) do histórico. Deseja continuar?`)) return;
      setCategoryBusy(true);
      try {
        await updateDoc(doc(db, 'users', user.uid, 'categories', category.id), { archived: !category.archived, updatedAt: new Date().toISOString() });
        setCategoryMessage(category.archived ? 'Categoria reativada.' : 'Categoria arquivada. Os lançamentos existentes foram preservados.');
      } catch (error) { console.error('Erro ao arquivar categoria', error); setCategoryMessage('Não foi possível alterar a categoria.'); }
      finally { setCategoryBusy(false); }
    };
    const deleteCategory = async (category: any) => {
      if (!user) return;
      if (category.systemKey === 'sales') { setCategoryMessage('A categoria especial de vendas não pode ser excluída.'); return; }
      const children = categories.filter((item: any) => item.parentCategoryId === category.id);
      if (!category.parentCategoryId && children.length) { setCategoryMessage('Exclua primeiro as subcategorias desta categoria.'); return; }
      const usage = categoryUsageCount(category);
      if (usage) { setCategoryMessage('Esta categoria está vinculada a ' + usage + ' lançamento(s). Arquive-a ou renomeie-a para preservar o histórico.'); return; }
      if (!window.confirm('Excluir a categoria “' + category.name + '”?')) return;
      setCategoryBusy(true);
      try { await deleteDoc(doc(db, 'users', user.uid, 'categories', category.id)); setCategoryMessage('Categoria excluída.'); }
      catch (error) { console.error('Erro ao excluir categoria', error); setCategoryMessage('Não foi possível excluir a categoria.'); }
      finally { setCategoryBusy(false); }
    };
    return (
      <div className="animate-fadeIn pb-8 max-w-2xl mx-auto">
        <div className="mb-5">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Categorias</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Gerencie as categorias de receitas e despesas.</p>
        </div>
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-4">
                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Categorias</h3>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Categorias são separadas entre receitas e despesas. Subcategorias são opcionais; Vendas permanece isolada. Renomear atualiza o histórico e arquivar preserva os lançamentos.</p>
              </div>
              <form onSubmit={saveCategory} className="mb-4 grid gap-2 sm:grid-cols-2">
                {!editingCategory && <select value={categoryType} onChange={event => { setCategoryType(event.target.value); setSelectedParentCategoryId(''); }} className="rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"><option value="expense">Despesa</option><option value="income">Receita</option></select>}
                {!editingCategory && <select value={selectedParentCategoryId} onChange={event => setSelectedParentCategoryId(event.target.value)} className="rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"><option value="">Categoria principal (sem pai)</option>{categories.filter((item: any) => item.type === categoryType && !item.archived && !item.parentCategoryId && item.systemKey !== 'sales').sort((x: any, y: any) => x.name.localeCompare(y.name, 'pt-BR')).map((item: any) => <option key={item.id} value={item.id}>Subcategoria de {item.name}</option>)}</select>}
                {editingCategory?.parentCategoryId && <p className="rounded-lg bg-gray-50 p-2.5 text-xs text-gray-600 dark:bg-gray-700 dark:text-gray-300 sm:col-span-2">Subcategoria de {categories.find((item: any) => item.id === editingCategory.parentCategoryId)?.name || 'categoria arquivada'}</p>}
                <input value={categoryName} onChange={event => setCategoryName(event.target.value)} maxLength={50} required placeholder={selectedParentCategoryId ? 'Nome da subcategoria' : 'Nome da categoria'} className="rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
                <div className="flex gap-2"><button type="submit" disabled={categoryBusy} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{categoryBusy ? 'Salvando…' : editingCategory ? 'Salvar' : selectedParentCategoryId ? 'Adicionar subcategoria' : 'Adicionar categoria'}</button>{editingCategory && <button type="button" onClick={resetCategoryForm} className="rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-700 dark:bg-gray-700 dark:text-gray-200">Cancelar</button>}</div>
              </form>
              <label className="mb-3 flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300"><input type="checkbox" checked={showArchivedCategories} onChange={event => setShowArchivedCategories(event.target.checked)} className="h-4 w-4 rounded text-blue-600" />Exibir categorias arquivadas</label>
              {categoryMessage && <p role="status" className="mb-3 rounded-lg bg-blue-50 p-2 text-xs text-blue-800 dark:bg-blue-900/30 dark:text-blue-200">{categoryMessage}</p>}
              <div className="space-y-2">
                {['expense', 'income'].map(type => {
                  const visibleCategories = categories.filter((category: any) => category.type === type && (showArchivedCategories || !category.archived));
                  const compareCategoryNames = (a: any, b: any) => String(a.name).localeCompare(String(b.name), 'pt-BR', { sensitivity: 'base' });
                  const parentCategories = visibleCategories.filter((category: any) => !category.parentCategoryId).sort(compareCategoryNames);
                  const rows = parentCategories.flatMap((parent: any) => [
                    parent,
                    ...visibleCategories.filter((category: any) => category.parentCategoryId === parent.id).sort(compareCategoryNames)
                  ]);
                  return <section key={type}>
                    <h4 className="mb-2 mt-4 text-xs font-bold uppercase text-gray-500 dark:text-gray-400">{type === 'expense' ? 'Despesas' : 'Receitas'}</h4>
                    {rows.length === 0 && <p className="text-xs text-gray-400">Nenhuma categoria.</p>}
                    {rows.map((category: any) => <div key={category.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-100 p-3 dark:border-gray-700 ${category.parentCategoryId ? 'ml-4 border-l-2 border-l-blue-300 dark:border-l-blue-700' : ''}` }>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-gray-800 dark:text-gray-100">{category.parentCategoryId ? <span className="mr-1 text-gray-400">↳</span> : null}{category.name}{category.parentCategoryId ? <span className="ml-1 text-[10px] font-normal text-gray-500 dark:text-gray-400">• {categories.find((item: any) => item.id === category.parentCategoryId)?.name}</span> : null}{category.archived ? <span className="ml-2 text-[10px] font-medium text-amber-600 dark:text-amber-300">Arquivada</span> : null}</p>
                        {category.systemKey === 'sales' ? <p className="mt-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">★ Categoria especial de vendas • não pode ser excluída ou arquivada</p> : <p className="mt-0.5 text-[10px] text-gray-500 dark:text-gray-400">{categoryUsageCount(category)} lançamento(s) vinculado(s)</p>}
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button type="button" disabled={categoryBusy} onClick={() => { setEditingCategory(category); setCategoryName(category.name); setCategoryType(category.type); setSelectedParentCategoryId(category.parentCategoryId || ''); setCategoryMessage(''); }} className="rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:text-blue-300 dark:hover:bg-blue-900/30">Renomear</button>
                        {category.systemKey !== 'sales' && <button type="button" disabled={categoryBusy} onClick={() => toggleCategoryArchive(category)} className="rounded-lg px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-300 dark:hover:bg-amber-900/30">{category.archived ? 'Reativar' : 'Arquivar'}</button>}
                        {category.systemKey !== 'sales' && <button type="button" disabled={categoryBusy} onClick={() => deleteCategory(category)} className="rounded-lg px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-900/30">Excluir</button>}
                      </div>
                    </div>)}
                  </section>;
                })}
              </div>
            </div>
      </div>
    );
  };

  const renderPlanningTab = () => {
    const activePlanCategories = categories
      .filter((category: any) => !category.archived && !category.parentCategoryId)
      .sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
    const expensePlanCategories = activePlanCategories.filter((category: any) => category.type === 'expense');
    const incomePlanCategories = activePlanCategories.filter((category: any) => category.type === 'income');
    const numberFromDraft = (value: any) => parseCurrencyToNumber(String(value ?? ''), currencyMaskEnabled);
    const parseMoney = (value: any) => {
      const number = Number(value);
      return Number.isFinite(number) ? number : 0;
    };
    const actuals: any = { expense: {}, income: {}, otherExpense: { total: 0, paid: 0, pending: 0 }, otherIncome: { total: 0, received: 0, pending: 0 } };
    const monthOf = (value: any) => String(value || '').slice(0, 7);
    const resolvePlanCategory = (tx: any) => {
      const leaf = categories.find((category: any) => category.id === tx.categoryId) ||
        categories.find((category: any) => category.type === tx.type && category.name === (tx.category || tx.parentCategory));
      if (leaf?.parentCategoryId) return categories.find((category: any) => category.id === leaf.parentCategoryId) || null;
      if (tx.parentCategoryId) return categories.find((category: any) => category.id === tx.parentCategoryId) || leaf || null;
      return leaf || categories.find((category: any) => !category.parentCategoryId && category.type === tx.type && category.name === tx.parentCategory) || null;
    };
    const addActual = (type: 'expense' | 'income', tx: any, month: string, amount: number, status: string, customCategory?: any) => {
      if (month !== planningSelectedMonth || amount <= 0) return;
      const resolvedRoot = customCategory || resolvePlanCategory(tx);
      const rootCategory = resolvedRoot && !resolvedRoot.archived ? resolvedRoot : null;
      const target = rootCategory ? actuals[type] : (type === 'expense' ? actuals.otherExpense : actuals.otherIncome);
      const key = rootCategory?.id || '__other__';
      if (rootCategory && !target[key]) target[key] = { total: 0, paid: 0, pending: 0, received: 0, children: {} };
      const bucket = rootCategory ? target[key] : target;
      bucket.total += amount;
      if (type === 'expense') {
        if (status === 'paid') bucket.paid += amount;
        else bucket.pending += amount;
      } else {
        if (status === 'paid') bucket.received += amount;
        else bucket.pending += amount;
      }
      const leaf = categories.find((category: any) => category.id === tx.categoryId);
      if (rootCategory && leaf?.parentCategoryId === rootCategory.id) {
        const childLabel = String(leaf.name || tx.subcategory || 'Subcategoria');
        bucket.children[childLabel] = (bucket.children[childLabel] || 0) + amount;
      }
    };
    const transactionsById = new Map((transactions || []).map((tx: any) => [tx.id, tx]));
    (transactions || []).forEach((tx: any) => {
      if (tx?.isCardPaymentEntry || (tx?.type !== 'expense' && tx?.type !== 'income')) return;
      const type: 'expense' | 'income' = tx.type;
      const amount = type === 'expense' ? parseMoney(tx.myAmount ?? tx.totalAmount) : parseMoney(tx.totalAmount ?? tx.myAmount);
      if (amount <= 0) return;
      if (type === 'expense' && planningBasis === 'invoiceDue' && tx.isCardPaidExpense && Array.isArray(tx.linkedCardTransactionIds)) {
        const cardCharges = tx.linkedCardTransactionIds.map((id: string) => transactionsById.get(id)).filter((entry: any) => entry?.isCardPaymentEntry);
        const sourceTotal = parseMoney(tx.totalAmount);
        if (cardCharges.length && sourceTotal > 0) {
          cardCharges.forEach((charge: any) => {
            const ratio = parseMoney(charge.totalAmount) / sourceTotal;
            const allocatedAmount = amount * ratio;
            addActual('expense', tx, monthOf(charge.date), allocatedAmount, charge.status === 'paid' ? 'paid' : 'pending');
          });
          return;
        }
      }
      if (type === 'income') {
        const receivableSplits = Array.isArray(tx.splits) ? tx.splits.filter((split: any) => split?.isSaleReceivable) : [];
        if (receivableSplits.length) {
          receivableSplits.forEach((split: any) => {
            const splitAmount = parseMoney(split.amount);
            const isReceived = Boolean(split.paid || split.received);
            addActual('income', tx, monthOf(isReceived ? (split.receivedDate || tx.paymentDate || tx.date) : tx.date), splitAmount, isReceived ? 'paid' : 'pending');
          });
          return;
        }
        const isReceived = tx.status === 'paid';
        addActual('income', tx, monthOf(isReceived ? (tx.paymentDate || tx.date) : tx.date), amount, isReceived ? 'paid' : 'pending');
        return;
      }
      const recurringDescription = String(tx.desc || '');
      const recurringInstance = recurringDescription.includes(' (Mês ') && recurringDescription.endsWith(')');
      const expenseDate = planningBasis === 'invoiceDue'
        ? tx.date
        : (recurringInstance ? tx.date : (tx.purchaseDate || tx.date));
      addActual('expense', tx, monthOf(expenseDate), amount, tx.status === 'paid' ? 'paid' : 'pending');
    });

    const getAmountForCategory = (category: any, type: 'expense' | 'income') =>
      numberFromDraft(type === 'expense' ? planningDraft.expenseLimits?.[category.id] : planningDraft.incomeGoals?.[category.id]);
    const totalExpensePlan = expensePlanCategories.reduce((sum: number, category: any) => sum + getAmountForCategory(category, 'expense'), 0);
    const totalIncomeGoal = incomePlanCategories.reduce((sum: number, category: any) => sum + getAmountForCategory(category, 'income'), 0);
    const totalExpensesExecuted = Object.values(actuals.expense).reduce((sum: number, entry: any) => sum + entry.total, 0) + actuals.otherExpense.total;
    const totalIncomeReceived = Object.values(actuals.income).reduce((sum: number, entry: any) => sum + entry.received, 0) + actuals.otherIncome.received;
    const totalIncomePending = Object.values(actuals.income).reduce((sum: number, entry: any) => sum + entry.pending, 0) + actuals.otherIncome.pending;
    const updateDraftAmount = (type: 'expense' | 'income', categoryId: string, value: string) => {
      const key = type === 'expense' ? 'expenseLimits' : 'incomeGoals';
      setPlanningDraft((previous: any) => ({ ...previous, [key]: { ...(previous[key] || {}), [categoryId]: formatCurrencyEntry(value, currencyMaskEnabled) } }));
    };
    const copyPreviousMonth = () => {
      const previousDate = new Date(planningSelectedMonth + '-01T12:00:00');
      previousDate.setMonth(previousDate.getMonth() - 1);
      const previousMonthKey = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`;
      const previousPlan = planningBudgets[previousMonthKey];
      if (!previousPlan) {
        setPlanningMessage('Não há planejamento salvo no mês anterior para copiar.');
        return;
      }
      const showValue = (value: any) => value === undefined || value === null || value === '' ? '' : formatCurrencyValueForEntry(value, currencyMaskEnabled);
      setPlanningDraft({
        expenseLimits: Object.fromEntries(Object.entries(previousPlan.expenseLimits || {}).map(([id, value]) => [id, showValue(value)])),
        incomeGoals: Object.fromEntries(Object.entries(previousPlan.incomeGoals || {}).map(([id, value]) => [id, showValue(value)]))
      });
      setPlanningMessage(`Planejamento de ${String(previousDate.getMonth() + 1).padStart(2, '0')}/${previousDate.getFullYear()} copiado. Clique em Salvar planejamento para gravar.`);
    };
    const savePlanning = async () => {
      if (!user || planningSaveBusy) return;
      const cleanValues = (values: Record<string, any>) => Object.fromEntries(
        Object.entries(values || {}).map(([id, value]) => [id, numberFromDraft(value)]).filter(([, value]) => Number(value) > 0)
      );
      setPlanningSaveBusy(true);
      setPlanningMessage('');
      try {
        await setDoc(doc(db, 'users', user.uid, 'financialPlans', planningSelectedMonth), {
          month: planningSelectedMonth,
          expenseLimits: cleanValues(planningDraft.expenseLimits),
          incomeGoals: cleanValues(planningDraft.incomeGoals),
          updatedAt: new Date().toISOString()
        });
        setPlanningMessage('Planejamento salvo.');
      } catch (error) {
        console.error('Erro ao salvar planejamento financeiro', error);
        setPlanningMessage('Não foi possível salvar o planejamento. Tente novamente.');
      } finally {
        setPlanningSaveBusy(false);
      }
    };
    const progressPercent = (actual: number, planned: number) => planned > 0 ? Math.min(100, Math.max(0, actual / planned * 100)) : 0;
    const renderPlanRows = (type: 'expense' | 'income', planCategories: any[]) => {
      const isExpense = type === 'expense';
      const actualMap = actuals[type];
      return <div className="space-y-3">
        {planCategories.map((category: any) => {
          const planned = getAmountForCategory(category, type);
          const entry = actualMap[category.id] || { total: 0, paid: 0, pending: 0, received: 0, children: {} };
          const executed = isExpense ? entry.total : entry.received;
          const progress = progressPercent(executed, planned);
          const exceeded = isExpense && planned > 0 && executed > planned;
          const reached = !isExpense && planned > 0 && executed >= planned;
          const progressColor = exceeded ? 'bg-red-500' : reached ? 'bg-emerald-500' : progress >= 80 ? 'bg-amber-500' : 'bg-blue-500';
          return <article key={category.id} className="rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px] sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-semibold text-gray-800 dark:text-gray-100">{category.name}</h4>
                  {planned <= 0 && <span className="text-[11px] text-gray-400">Sem {isExpense ? 'teto' : 'meta'}</span>}
                  {exceeded && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-900/40 dark:text-red-300">Acima do teto</span>}
                  {reached && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">Meta atingida</span>}
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {isExpense
                    ? `Executado ${formatBRL(entry.total)} • Pago ${formatBRL(entry.paid)} • Em aberto ${formatBRL(entry.pending)}`
                    : `Recebido ${formatBRL(entry.received)} • Pendente ${formatBRL(entry.pending)}`}
                </p>
                {Object.keys(entry.children || {}).length > 0 && <details className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  <summary className="cursor-pointer font-medium text-blue-600 dark:text-blue-400">Ver detalhamento por subcategoria</summary>
                  <div className="mt-1 space-y-1 pl-3">{Object.entries(entry.children).sort((a: any, b: any) => String(a[0]).localeCompare(String(b[0]), 'pt-BR')).map(([name, amount]: any) => <div key={name} className="flex justify-between gap-2"><span>{name}</span><span>R$ {formatBRL(amount)}</span></div>)}</div>
                </details>}
                {planned > 0 && <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700"><div className={`h-full rounded-full transition-all ${progressColor}`} style={{ width: `${progress}%` }} /></div>}
              </div>
              <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {isExpense ? 'Teto mensal (R$)' : 'Meta mensal (R$)'}
                <input type="text" inputMode="decimal" value={type === 'expense' ? (planningDraft.expenseLimits?.[category.id] || '') : (planningDraft.incomeGoals?.[category.id] || '')} onChange={event => updateDraftAmount(type, category.id, event.target.value)} placeholder="R$ 0,00" className="mt-1 w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
              </label>
            </div>
          </article>;
        })}
        {isExpense && actuals.otherExpense.total > 0 && <article className="rounded-xl border border-dashed border-gray-300 p-3 text-sm dark:border-gray-600"><strong className="text-gray-700 dark:text-gray-200">Categorias arquivadas ou sem categoria</strong><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Executado R$ {formatBRL(actuals.otherExpense.total)} • Pago R$ {formatBRL(actuals.otherExpense.paid)} • Em aberto R$ {formatBRL(actuals.otherExpense.pending)}</p></article>}
        {!isExpense && actuals.otherIncome.total > 0 && <article className="rounded-xl border border-dashed border-gray-300 p-3 text-sm dark:border-gray-600"><strong className="text-gray-700 dark:text-gray-200">Categorias arquivadas ou sem categoria</strong><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Recebido R$ {formatBRL(actuals.otherIncome.received)} • Pendente R$ {formatBRL(actuals.otherIncome.pending)}</p></article>}
      </div>;
    };

    const planningMonthLabel = new Date(`${planningSelectedMonth}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const planningMonthNames = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
    return <div className="animate-fadeIn space-y-5 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Planejamento Financeiro</h2><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Compare metas e tetos com os lançamentos do mês.</p></div>
        <div className="max-w-xl">
          <button type="button" onClick={() => { setPlanningCalendarYear(Number(planningSelectedMonth.slice(0, 4)) || new Date().getFullYear()); setPlanningCalendarOpen(open => !open); }} aria-expanded={planningCalendarOpen} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold capitalize text-gray-700 shadow-sm hover:border-blue-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Mês de Referência:</span>
            <span>{planningMonthLabel}</span>
            <Icons.ChevronDown size={16} className={planningCalendarOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
          </button>
          {planningCalendarOpen && <div className="mt-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Escolher mês</span>
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Ano anterior" onClick={() => setPlanningCalendarYear(year => year - 1)} className="rounded-lg px-2 py-1 font-bold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">‹</button>
                <span className="min-w-12 text-center font-bold text-gray-800 dark:text-gray-100">{planningCalendarYear}</span>
                <button type="button" aria-label="Próximo ano" onClick={() => setPlanningCalendarYear(year => year + 1)} className="rounded-lg px-2 py-1 font-bold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">›</button>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {planningMonthNames.map((name, index) => {
                const monthValue = `${planningCalendarYear}-${String(index + 1).padStart(2, '0')}`;
                const active = planningSelectedMonth === monthValue;
                return <button key={monthValue} type="button" onClick={() => { setPlanningSelectedMonth(monthValue); setPlanningCalendarOpen(false); }} className={`rounded-lg px-2 py-2 text-xs font-bold transition-colors ${active ? 'bg-blue-600 text-white shadow' : 'bg-gray-50 text-gray-600 hover:bg-blue-50 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'}`}>{name}</button>;
              })}
            </div>
          </div>}
        </div>
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400">Despesas agrupadas por: {planningBasis === 'invoiceDue' ? 'vencimento da fatura do cartão' : 'mês da compra/lançamento'}.</p>

      <div className="grid gap-3 md:grid-cols-3">
        <article className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-900/20">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Receitas</p><p className="mt-1 text-lg font-bold text-gray-800 dark:text-gray-100">Meta R$ {formatBRL(totalIncomeGoal)}</p><p className="text-xs text-gray-600 dark:text-gray-300">Recebido R$ {formatBRL(totalIncomeReceived)} • Pendente R$ {formatBRL(totalIncomePending)}</p>
        </article>
        <article className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-900/20">
          <p className="text-xs font-semibold text-red-700 dark:text-red-300">Despesas</p><p className="mt-1 text-lg font-bold text-gray-800 dark:text-gray-100">Teto R$ {formatBRL(totalExpensePlan)}</p><p className="text-xs text-gray-600 dark:text-gray-300">Executado R$ {formatBRL(totalExpensesExecuted)} • Restante {totalExpensePlan - totalExpensesExecuted < 0 ? '−' : ''}R$ {formatBRL(Math.abs(totalExpensePlan - totalExpensesExecuted))}</p>
        </article>
        <article className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-900/20">
          <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">Saldo planejado</p><p className="mt-1 text-lg font-bold text-gray-800 dark:text-gray-100">R$ {formatBRL(totalIncomeGoal - totalExpensePlan)}</p><p className="text-xs text-gray-600 dark:text-gray-300">Saldo realizado: R$ {formatBRL(totalIncomeReceived - totalExpensesExecuted)}</p>
        </article>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={copyPreviousMonth} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">Copiar mês anterior</button>
        <button type="button" onClick={savePlanning} disabled={!user || planningSaveBusy} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{planningSaveBusy ? 'Salvando...' : 'Salvar planejamento'}</button>
      </div>
      {planningMessage && <p role="status" className="text-right text-xs text-gray-600 dark:text-gray-300">{planningMessage}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/30">
          <div className="mb-3"><h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Tetos de despesas</h3><p className="text-xs text-gray-500 dark:text-gray-400">O executado considera somente a sua parte nas despesas divididas.</p></div>
          {renderPlanRows('expense', expensePlanCategories)}
        </section>
        <section className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/30">
          <div className="mb-3"><h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">Metas de receitas</h3><p className="text-xs text-gray-500 dark:text-gray-400">Recebido e pendente aparecem separados por categoria.</p></div>
          {renderPlanRows('income', incomePlanCategories)}
        </section>
      </div>
    </div>;
  };

  const MoreTab = () => (
    <div className="animate-fadeIn pb-8 max-w-2xl mx-auto">
      <h2 className="mb-2 text-2xl font-bold text-gray-800 dark:text-gray-100">Mais</h2>
      <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">Acesse outras rotinas do sistema.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => setActiveTab('planning')} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700">
          <span className="rounded-lg bg-amber-100 p-3 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"><Icons.TrendingUp size={22} /></span><span><strong className="block text-sm text-gray-800 dark:text-gray-100">Planejamento Financeiro</strong><span className="text-xs text-gray-500 dark:text-gray-400">Metas de receita e tetos de despesas</span></span>
        </button>
        <button type="button" onClick={() => setActiveTab('investments')} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700">
          <span className="rounded-lg bg-blue-100 p-3 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"><Icons.TrendingUp size={22} /></span><span><strong className="block text-sm text-gray-800 dark:text-gray-100">Ativos</strong><span className="text-xs text-gray-500 dark:text-gray-400">Carteira e proventos</span></span>
        </button>
        <button type="button" onClick={() => setActiveTab('categories')} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700">
          <span className="rounded-lg bg-emerald-100 p-3 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"><Icons.Tag size={22} /></span><span><strong className="block text-sm text-gray-800 dark:text-gray-100">Categorias</strong><span className="text-xs text-gray-500 dark:text-gray-400">Cadastrar e organizar categorias</span></span>
        </button>
        <button type="button" onClick={() => setActiveTab('settings')} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700">
          <span className="rounded-lg bg-gray-100 p-3 text-gray-700 dark:bg-gray-700 dark:text-gray-200"><Icons.Settings size={22} /></span><span><strong className="block text-sm text-gray-800 dark:text-gray-100">Configurações e dados</strong><span className="text-xs text-gray-500 dark:text-gray-400">Preferências, backup e conta</span></span>
        </button>
      </div>
    </div>
  );

  const SettingsTab = () => {
    const [importMsg, setImportMsg] = useState({ text: '', type: '' });
    const [isProcessing, setIsProcessing] = useState(false);


    const handleExportJSON = () => {
      const data = { transactions, cards, investments, salesHistory, investmentProceeds, personSettlements, categories };
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `financas_backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchorNode); downloadAnchorNode.click(); downloadAnchorNode.remove();
      setImportMsg({ text: 'Backup exportado com sucesso!', type: 'success' });
    };

    const handleImportJSON = async (event: any) => {
      const file = event.target.files[0];
      if (!file || !user) return;
      setIsProcessing(true);
      setImportMsg({ text: 'Restaurando backup...', type: 'info' });
      
      const reader = new FileReader();
      reader.onload = async (e: any) => {
        try {
          const data = JSON.parse(e.target.result);
          if (data.cards) for (const card of data.cards) await setDoc(doc(db, 'users', user.uid, 'cards', card.id), card);
          if (data.categories) for (const category of data.categories) await setDoc(doc(db, 'users', user.uid, 'categories', category.id), category);
          if (data.transactions) for (const tx of data.transactions) await setDoc(doc(db, 'users', user.uid, 'transactions', tx.id), tx);
          if (data.investments) for (const inv of data.investments) await setDoc(doc(db, 'users', user.uid, 'investments', inv.id), inv);
          if (data.salesHistory) for (const sale of data.salesHistory) await setDoc(doc(db, 'users', user.uid, 'salesHistory', sale.id), sale);
          if (data.investmentProceeds) for (const proceed of data.investmentProceeds) await setDoc(doc(db, 'users', user.uid, 'investmentProceeds', proceed.id), proceed);
          if (data.personSettlements) for (const settlement of data.personSettlements) await setDoc(doc(db, 'users', user.uid, 'personSettlements', settlement.id), settlement);
          setImportMsg({ text: 'Backup restaurado com sucesso!', type: 'success' });
        } catch (err) { setImportMsg({ text: 'Erro ao importar.', type: 'error' }); } 
        finally { setIsProcessing(false); event.target.value = ''; }
      };
      reader.readAsText(file);
    };

    const handleExportCSV = () => {
      let csvContent = "ID;Tipo;Descricao;Data;ValorTotal;MetodoID;Status\n";
      transactions.forEach(tx => {
        const row = [tx.id, tx.type, (tx.desc || '').replace(/;/g, ''), tx.date, (parseFloat(tx.totalAmount)||0).toFixed(2), tx.methodId, tx.status];
        csvContent += row.join(";") + "\n";
      });
      const dataStr = "data:text/csv;charset=utf-8,\uFEFF" + encodeURIComponent(csvContent);
      const downloadAnchorNode = document.createElement('a'); downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `planilha_lancamentos_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(downloadAnchorNode); downloadAnchorNode.click(); downloadAnchorNode.remove();
      setImportMsg({ text: 'Planilha CSV gerada!', type: 'success' });
    };

    const handleImportCSV = async (event: any) => {
      const file = event.target.files[0];
      if (!file || !user) return;
      setIsProcessing(true);
      setImportMsg({ text: 'Lendo planilha...', type: 'info' });

      const reader = new FileReader();
      reader.onload = async (e: any) => {
        try {
          const text = e.target.result;
          const lines = text.split('\n');
          let importCount = 0;
          for(let i = 1; i < lines.length; i++) {
            if(!lines[i].trim()) continue;
            const cols = lines[i].split(';');
            if(cols.length < 5) continue;
            const id = cols[0].trim(), type = cols[1].trim(), desc = cols[2].trim(), date = cols[3].trim();
            const val = parseFloat(cols[4].trim().replace(',', '.')) || 0;
            const methodId = cols[5]?.trim() || 'pix';
            const status = cols[6]?.trim() || 'pending';

            if(id) await updateDoc(doc(db, 'users', user.uid, 'transactions', id), { type, desc, date, totalAmount: val, methodId, status });
            else await setDoc(doc(collection(db, 'users', user.uid, 'transactions')), { type, desc, date, totalAmount: val, myAmount: val, methodId, status, method: 'Via Planilha', createdAt: new Date().toISOString()});
            importCount++;
          }
          setImportMsg({ text: `${importCount} lançamentos importados!`, type: 'success' });
        } catch (err) { setImportMsg({ text: 'Erro ao ler a planilha.', type: 'error' }); } 
        finally { setIsProcessing(false); event.target.value = ''; }
      };
      reader.readAsText(file);
    };

    return (
      <div className="animate-fadeIn pb-8 max-w-2xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-6">Configurações e Dados</h2>
        
        {importMsg.text && (
          <div className={`p-4 mb-6 rounded-lg text-sm font-medium ${importMsg.type === 'success' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : importMsg.type === 'error' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' : 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'}`}>
            {importMsg.text}
          </div>
        )}

        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm mb-4">
             <div className="flex items-center justify-between">
                <div>
                   <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-1">Minha Conta</h3>
                   <p className="text-sm text-gray-600 dark:text-gray-400">{user?.email}</p>
                </div>
                <button onClick={handleLogout} className="bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-800/50 px-4 py-2 rounded-lg font-medium transition-colors">Sair</button>
             </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-3">Entrada de valores</h3>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                <input type="radio" name="currency-mask" checked={currencyMaskEnabled} onChange={() => saveCurrencyMaskPreference(true)} className="mt-1 h-4 w-4 text-blue-600" />
                <span>
                  <strong className="block text-sm text-gray-800 dark:text-gray-100">Máscara automática</strong>
                  <span className="text-xs text-gray-500 dark:text-gray-400">A digitação é em centavos: 5 vira R$ 0,05.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                <input type="radio" name="currency-mask" checked={!currencyMaskEnabled} onChange={() => saveCurrencyMaskPreference(false)} className="mt-1 h-4 w-4 text-blue-600" />
                <span>
                  <strong className="block text-sm text-gray-800 dark:text-gray-100">Sem máscara</strong>
                  <span className="text-xs text-gray-500 dark:text-gray-400">Digite o valor normalmente: 5 representa R$ 5,00.</span>
                </span>
              </label>
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">A preferência fica salva na sua conta e vale para os campos monetários de lançamentos, contas, cartões e ativos.</p>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-3">Período do Planejamento</h3>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                <input type="radio" name="planning-basis" checked={planningBasis === 'purchase'} onChange={() => savePlanningBasis('purchase')} className="mt-1 h-4 w-4 text-blue-600" />
                <span><strong className="block text-sm text-gray-800 dark:text-gray-100">Mês da compra/lançamento</strong><span className="text-xs text-gray-500 dark:text-gray-400">Parcelas da compra entram no mês em que a compra foi feita.</span></span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                <input type="radio" name="planning-basis" checked={planningBasis === 'invoiceDue'} onChange={() => savePlanningBasis('invoiceDue')} className="mt-1 h-4 w-4 text-blue-600" />
                <span><strong className="block text-sm text-gray-800 dark:text-gray-100">Mês do vencimento da fatura</strong><span className="text-xs text-gray-500 dark:text-gray-400">Compras no cartão entram no mês da fatura; Pix, boleto e débito seguem o mês do lançamento.</span></span>
              </label>
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">A preferência fica salva na sua conta e define como as despesas são distribuídas no Planejamento Financeiro.</p>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <h3 className="mb-2 text-lg font-bold text-gray-800 dark:text-gray-100">Assistente financeiro com IA</h3>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
              <input type="checkbox" checked={aiAssistantEnabled} onChange={event => saveAiAssistantPreference(event.target.checked)} className="mt-1 h-4 w-4 rounded text-blue-600" />
              <span><strong className="block text-sm text-gray-800 dark:text-gray-100">Habilitar uso de IA</strong><span className="text-xs text-gray-500 dark:text-gray-400">Permite consultar análises e resumos dos lançamentos. O assistente é somente de leitura e não altera seus dados. A pergunta e os dados necessários para respondê-la são enviados à API do Gemini.</span></span>
            </label>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Quando habilitado, o ícone do assistente aparece ao lado do botão de tema. Você pode desativar esta opção a qualquer momento.</p>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <h3 className="mb-2 text-lg font-bold text-gray-800 dark:text-gray-100">Acertos entre pessoas</h3>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
              <input type="checkbox" checked={personSettlementEnabled} onChange={event => savePersonSettlementPreference(event.target.checked)} className="mt-1 h-4 w-4 rounded text-indigo-600" />
              <span><strong className="block text-sm text-gray-800 dark:text-gray-100">Habilitar controle de acertos</strong><span className="text-xs text-gray-500 dark:text-gray-400">Mostra a subaba Acertos em Cobrar e a opção de vincular despesas a uma pessoa ou instituição.</span></span>
            </label>
          </div>



          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-1 flex items-center gap-2"><Icons.Calendar size={20} /> Editar via Planilha (CSV)</h3>
            <div className="flex flex-col md:flex-row gap-3 mt-4">
              <button onClick={handleExportCSV} className="flex-1 bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-lg flex items-center justify-center gap-2 font-medium transition-colors"><Icons.Download size={20} /> Baixar Planilha</button>
              <label className={`flex-1 ${isProcessing ? 'bg-gray-400' : 'bg-white dark:bg-gray-700 border border-green-600 dark:border-green-500 text-green-700 dark:text-green-500 hover:bg-green-50 dark:hover:bg-gray-600 cursor-pointer'} px-4 py-2.5 rounded-lg flex items-center justify-center gap-2 font-medium inline-flex transition-colors`}>
                <Icons.Upload size={20} /> {isProcessing ? 'Enviando...' : 'Importar Planilha'}
                <input type="file" accept=".csv" onChange={handleImportCSV} className="hidden" disabled={isProcessing} />
              </label>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-1 flex items-center gap-2"><Icons.Cloud size={20} /> Backup do Sistema (JSON)</h3>
            <div className="flex flex-col md:flex-row gap-3 mt-4">
              <button onClick={handleExportJSON} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg flex items-center justify-center gap-2 font-medium transition-colors"><Icons.Download size={20} /> Baixar Backup</button>
              <label className={`flex-1 ${isProcessing ? 'bg-gray-400' : 'bg-gray-800 dark:bg-gray-700 hover:bg-gray-900 dark:hover:bg-gray-600 text-white cursor-pointer'} px-4 py-2.5 rounded-lg flex items-center justify-center gap-2 font-medium inline-flex transition-colors`}>
                <Icons.Upload size={20} /> {isProcessing ? 'Enviando...' : 'Restaurar Backup'}
                <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" disabled={isProcessing} />
              </label>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (isAuthChecking) return <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-gray-900 text-blue-600 font-bold">Carregando...</div>;

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-gray-900 flex flex-col items-center justify-center p-4">
         <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl shadow-lg text-center max-w-sm w-full border border-gray-100 dark:border-gray-700">
            <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
               <Icons.Wallet size={32} />
            </div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-2">Finanças Inteligentes</h1>
            <p className="text-gray-500 dark:text-gray-400 mb-8 text-sm">Faça login com o Google para sincronizar seus dados de forma segura em todos os seus dispositivos.</p>
            {loginError && <div className="mb-4 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 p-2 rounded-lg">{loginError}</div>}
            <button onClick={handleGoogleLogin} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition-colors shadow-md flex justify-center items-center gap-2">
               Entrar com o Google
            </button>
         </div>
      </div>
    );
  }

  const moreSectionActive = ['more', 'investments', 'categories', 'settings'].includes(activeTab);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-900 text-gray-800 dark:text-gray-100 font-sans pb-24 transition-colors duration-300">
      <header className="bg-blue-700 dark:bg-gray-800 text-white pt-8 pb-6 px-6 rounded-b-[2.5rem] shadow-sm relative z-10 transition-colors duration-300">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Finanças Inteligentes</h1>
            <p className="text-blue-100 text-xs mt-1 flex items-center gap-1">
              <Icons.Cloud size={16} /> Sincronizado
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={toggleDarkMode} title="Alternar Tema" className="p-2.5 rounded-full bg-blue-600 dark:bg-gray-700 text-blue-100 dark:text-gray-300 hover:bg-blue-500 dark:hover:bg-gray-600 hover:text-white transition-colors">
              {isDarkMode ? <Icons.Sun size={20} /> : <Icons.Moon size={20} />}
            </button>
            {aiAssistantEnabled && <button type="button" onClick={() => setAssistantOpen(true)} title="Assistente financeiro com IA" aria-label="Abrir assistente financeiro com IA" className="p-2.5 rounded-full bg-blue-600 dark:bg-gray-700 text-blue-100 dark:text-gray-300 hover:bg-blue-500 dark:hover:bg-gray-600 hover:text-white transition-colors">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z"/><path d="M19 14l1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14z"/></svg>
            </button>}
            <button onClick={() => setActiveTab('settings')} title="Configurações e Backup" className={`p-2.5 rounded-full transition-colors ${activeTab === 'settings' ? 'bg-blue-800 dark:bg-gray-600 text-white' : 'bg-blue-600 dark:bg-gray-700 text-blue-100 dark:text-gray-300 hover:bg-blue-500 dark:hover:bg-gray-600 hover:text-white'}`}>
              <Icons.Settings size={24} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 mt-6 relative z-0">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'cards' && <CardsManagement />}
        {activeTab === 'add' && <TransactionForm />}
        {activeTab === 'collections' && <CollectionsTab />}
        {activeTab === 'investments' && <InvestmentsTab />}
        {activeTab === 'history' && <History />}
        {activeTab === 'settings' && <SettingsTab />}
        {activeTab === 'categories' && <CategoriesTab />}
        {activeTab === 'planning' && renderPlanningTab()}
        {activeTab === 'more' && <MoreTab />}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.05)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.5)] z-50 transition-colors duration-300">
        <div className="max-w-md mx-auto flex justify-between items-center px-4 py-1">
          
          <button onClick={() => setActiveTab('dashboard')} className={`flex flex-col items-center p-2 w-14 transition-colors ${activeTab === 'dashboard' ? 'text-blue-700 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}>
            <Icons.Home size={20} /> <span className="text-[9px] font-medium mt-1">Início</span>
          </button>
          
          <button onClick={() => setActiveTab('cards')} className={`flex flex-col items-center p-2 w-14 transition-colors ${activeTab === 'cards' ? 'text-blue-700 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}>
            <Icons.Wallet size={20} /> <span className="text-[9px] font-medium mt-1">Cartões</span>
          </button>
          
          <div className="relative -top-6">
            <button onClick={() => setActiveTab('add')} className={`flex items-center justify-center w-14 h-14 rounded-full shadow-lg text-white transition-transform ${activeTab === 'add' ? 'bg-blue-800 dark:bg-blue-500 scale-110' : 'bg-blue-600 dark:bg-blue-600 hover:bg-blue-700 dark:hover:bg-blue-500'}`}>
              <Icons.Plus size={24} />
            </button>
          </div>

          <button onClick={() => setActiveTab('collections')} className={`flex flex-col items-center p-2 w-14 transition-colors ${activeTab === 'collections' ? 'text-blue-700 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}>
            <Icons.Message size={20} /> <span className="text-[9px] font-medium mt-1">Cobrar</span>
          </button>

          <button onClick={() => setActiveTab('history')} className={`flex flex-col items-center p-2 w-14 transition-colors ${activeTab === 'history' ? 'text-blue-700 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}>
            <Icons.Calendar size={20} /> <span className="text-[9px] font-medium mt-1">Faturas</span>
          </button>

          <button type="button" onClick={() => setActiveTab('more')} aria-label="Mais rotinas" className={`flex flex-col items-center p-2 w-14 transition-colors ${moreSectionActive ? 'text-blue-700 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}`}>
            <Icons.MoreHorizontal size={20} /> <span className="text-[9px] font-medium mt-1">Mais</span>
          </button>

        </div>
      </nav>

      {assistantOpen && aiAssistantEnabled && <AIAssistantModal user={user} onClose={() => setAssistantOpen(false)} />}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fadeIn { animation: fadeIn 0.3s ease-out forwards; }
        .pb-safe { padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        
        .dark { background-color: #111827 !important; color: #f3f4f6 !important; }
        .dark .bg-slate-50 { background-color: #111827 !important; }
        html[data-theme="dark"] #root, body[data-theme="dark"] #root { background-color: #111827 !important; color: #f3f4f6 !important; }
        html[data-theme="light"] #root, body[data-theme="light"] #root { background-color: #f8fafc !important; color: #1f2937 !important; }
        .dark .text-slate-900 { color: #f3f4f6 !important; }
        .dark .bg-white { background-color: #1f2937 !important; border-color: #374151 !important; }
        .dark .bg-gray-50 { background-color: #111827 !important; border-color: #374151 !important; }
        .dark .bg-gray-100 { background-color: #374151 !important; }
        .dark .bg-gray-200 { background-color: #4b5563 !important; }
        .dark .text-gray-800 { color: #f3f4f6 !important; }
        .dark .text-gray-700 { color: #d1d5db !important; }
        .dark .text-gray-600 { color: #9ca3af !important; }
        .dark .text-gray-500 { color: #6b7280 !important; }
        .dark .border-gray-100, .dark .border-gray-200, .dark .border-gray-300 { border-color: #374151 !important; }
        .dark input, .dark select, .dark textarea { background-color: #374151 !important; color: #f3f4f6 !important; border-color: #4b5563 !important; }
      `}} />
    </div>
  );
}
