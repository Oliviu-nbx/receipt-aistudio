import React, { useState, useEffect, useMemo } from 'react';
import { auth, db } from '../firebase';
import { collection, query, where, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { LogOut, Users, FileSpreadsheet, FileText, Building, Mail, Plus, Trash2, Search, CreditCard, Loader2, AlertCircle, ChevronLeft, Settings, CheckCircle2, XCircle, Clock, BarChart3, DollarSign } from 'lucide-react';
import { motion } from 'motion/react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format, parseISO, startOfMonth, endOfMonth, subMonths, startOfYear, isWithinInterval } from 'date-fns';
import { PricingModal } from './PricingModal';
import { ImageUploader } from './ImageUploader';
import { ReceiptDisplay } from './ReceiptDisplay';
import { SettingsModal } from './SettingsModal';
import { ImageModal } from './ImageModal';
import { EmployeeBudgetModal } from './EmployeeBudgetModal';
import { analyzeReceipt, ReceiptData } from '../services/gemini';
import { useTranslation } from '../i18n';
import toast from 'react-hot-toast';

interface CompanyDashboardProps {
  user: any;
  userData: any;
}

export function CompanyDashboard({ user, userData }: CompanyDashboardProps) {
  const { t } = useTranslation();
  const [receipts, setReceipts] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [company, setCompany] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'receipts' | 'team' | 'approvals' | 'analytics'>('receipts');
  const [newInviteEmail, setNewInviteEmail] = useState('');
  const [newInviteRole, setNewInviteRole] = useState('employee');
  const [isInviting, setIsInviting] = useState(false);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [selectedEmployeeForBudget, setSelectedEmployeeForBudget] = useState<any>(null);
  
  // Filters
  const [filterEmployee, setFilterEmployee] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateRange, setDateRange] = useState('all');

  const currencySymbol = company?.currency === 'EUR' ? '€' : company?.currency === 'GBP' ? '£' : company?.currency === 'RON' ? 'lei' : '$';

  useEffect(() => {
    if (!userData?.companyId) return;

    // Fetch Receipts
    const qReceipts = query(collection(db, 'receipts'), where('companyId', '==', userData.companyId));
    const unsubReceipts = onSnapshot(qReceipts, (snapshot) => {
      const data: any[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
      setReceipts(data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    });

    // Fetch Invitations
    const qInvites = query(collection(db, 'invitations'), where('companyId', '==', userData.companyId));
    const unsubInvites = onSnapshot(qInvites, (snapshot) => {
      const data: any[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
      setInvitations(data);
    });

    // Fetch Employees
    const qEmployees = query(collection(db, 'users'), where('companyId', '==', userData.companyId));
    const unsubEmployees = onSnapshot(qEmployees, (snapshot) => {
      const data: any[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
      setEmployees(data);
    });

    // Fetch Company
    const unsubCompany = onSnapshot(doc(db, 'companies', userData.companyId), (doc) => {
      if (doc.exists()) {
        setCompany({ id: doc.id, ...doc.data() });
      }
    });

    return () => {
      unsubReceipts();
      unsubInvites();
      unsubEmployees();
      unsubCompany();
    };
  }, [userData?.companyId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInviteEmail.trim()) return;
    setIsInviting(true);
    try {
      const inviteId = Math.random().toString(36).substring(2, 15);
      await setDoc(doc(db, 'invitations', inviteId), {
        id: inviteId,
        email: newInviteEmail.trim().toLowerCase(),
        companyId: userData.companyId,
        role: newInviteRole,
        invitedBy: user.uid,
        createdAt: new Date().toISOString()
      });
      setNewInviteEmail('');
      setNewInviteRole('employee');
      toast.success('Invitation sent successfully');
    } catch (error) {
      console.error("Error sending invite", error);
      toast.error("Failed to send invite");
    } finally {
      setIsInviting(false);
    }
  };

  const cancelInvite = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'invitations', id));
      toast.success('Invitation cancelled');
    } catch (error) {
      console.error("Error canceling invite", error);
      toast.error("Failed to cancel invite");
    }
  };

  const handleSetBudget = async (employeeId: string, budget: number) => {
    try {
      await setDoc(doc(db, 'users', employeeId), {
        monthlyBudget: budget
      }, { merge: true });
      toast.success('Budget updated successfully');
    } catch (error) {
      console.error("Error updating budget", error);
      toast.error("Failed to update budget");
    }
  };

  const exportToExcel = () => {
    const processedData = filteredReceipts.map(r => {
      const itemsString = (r.items || []).map((i: any) => `${i.name} (${i.price})`).join('; ');
      return {
        Date: r.date,
        Merchant: r.merchant,
        Category: r.category,
        Total: r.total,
        Tax: r.tax || '',
        Employee: r.employeeName,
        Summary: r.summary,
        Items: itemsString
      };
    });

    if (processedData.length === 0) return;

    const ws = XLSX.utils.json_to_sheet(processedData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Company Receipts");
    XLSX.writeFile(wb, "company_receipts.xlsx");
  };

  const exportToPDF = () => {
    if (filteredReceipts.length === 0) return;

    const doc = new jsPDF();
    
    // Add Title
    doc.setFontSize(18);
    doc.text(`Expense Report - ${company?.name || 'Company'}`, 14, 22);
    
    // Add Meta
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Generated on: ${format(new Date(), 'MMM dd, yyyy')}`, 14, 30);
    doc.text(`Total Expenses: ${currencySymbol}${totalExpenses.toFixed(2)}`, 14, 36);

    const tableColumn = ["Date", "Merchant", "Category", "Employee", "Total"];
    const tableRows = filteredReceipts.map(r => [
      r.date || '-',
      r.merchant || '-',
      r.category || '-',
      r.employeeName || '-',
      `${currencySymbol}${r.total || '0.00'}`
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 45,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [79, 70, 229] }, // Indigo 600
    });

    doc.save("company_expenses.pdf");
  };

  const handleImageSelect = async (files: File[]) => {
    for (const file of files) {
      const receiptId = Math.random().toString(36).substring(2, 15);
      
      // Add local placeholder
      setReceipts(prev => [{
        id: receiptId,
        preview: URL.createObjectURL(file),
        status: 'processing',
        employeeId: user.uid,
        employeeName: userData.name,
        createdAt: new Date().toISOString()
      }, ...prev]);

      try {
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64String = reader.result as string;
          const base64Data = base64String.split(',')[1];
          
          try {
            const data = await analyzeReceipt(base64Data, file.type, company?.language, company?.taxRate);
            
            // Save to Firestore
            await setDoc(doc(db, 'receipts', receiptId), {
              id: receiptId,
              companyId: userData.companyId,
              employeeId: user.uid,
              employeeName: userData.name,
              merchant: data.merchant || '',
              date: data.date || '',
              category: data.category || '',
              total: data.total || 0,
              tax: data.tax || '',
              summary: data.summary || '',
              items: data.items || [],
              status: 'done',
              createdAt: new Date().toISOString()
            });
          } catch (err) {
            console.error(err);
            setReceipts(prev => prev.map(r => r.id === receiptId ? { ...r, status: 'error', error: 'Analysis failed' } : r));
          }
        };
        reader.readAsDataURL(file);
      } catch (err) {
        setReceipts(prev => prev.map(r => r.id === receiptId ? { ...r, status: 'error', error: 'Read failed' } : r));
      }
    }
  };

  const handleUpdateReceipt = async (id: string, updatedData: ReceiptData) => {
    try {
      await setDoc(doc(db, 'receipts', id), {
        merchant: updatedData.merchant || '',
        date: updatedData.date || '',
        category: updatedData.category || '',
        total: updatedData.total || 0,
        tax: updatedData.tax || '',
        summary: updatedData.summary || '',
        items: updatedData.items || []
      }, { merge: true });
      toast.success('Receipt updated successfully');
    } catch (error) {
      console.error("Error updating receipt", error);
      toast.error('Failed to update receipt');
    }
  };

  const removeReceipt = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'receipts', id));
      if (selectedReceiptId === id) setSelectedReceiptId(null);
      toast.success('Receipt deleted');
    } catch (error) {
      console.error("Error deleting receipt", error);
      toast.error('Failed to delete receipt');
    }
  };

  const handleApprove = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await setDoc(doc(db, 'receipts', id), { approvalStatus: 'approved' }, { merge: true });
      toast.success('Receipt approved');
    } catch (error) {
      console.error("Error approving receipt", error);
      toast.error('Failed to approve receipt');
    }
  };

  const handleReject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const reason = window.prompt("Reason for rejection:");
    if (reason === null) return; // Cancelled
    try {
      await setDoc(doc(db, 'receipts', id), { 
        approvalStatus: 'rejected',
        rejectionReason: reason || 'No reason provided'
      }, { merge: true });
      toast.success('Receipt rejected');
    } catch (error) {
      console.error("Error rejecting receipt", error);
      toast.error('Failed to reject receipt');
    }
  };

  const categories = Array.from(new Set(receipts.map(r => r.category).filter(Boolean)));
  
  const filteredReceipts = receipts.filter(r => {
    if (filterEmployee !== 'all' && r.employeeId !== filterEmployee) return false;
    if (filterCategory !== 'all' && r.category !== filterCategory) return false;
    if (searchQuery && !r.merchant?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    
    if (dateRange !== 'all' && r.date) {
      try {
        const rDate = new Date(r.date);
        const now = new Date();
        if (dateRange === 'thisMonth') {
          if (!isWithinInterval(rDate, { start: startOfMonth(now), end: endOfMonth(now) })) return false;
        } else if (dateRange === 'lastMonth') {
          const lastMonth = subMonths(now, 1);
          if (!isWithinInterval(rDate, { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) })) return false;
        } else if (dateRange === 'thisYear') {
          if (!isWithinInterval(rDate, { start: startOfYear(now), end: now })) return false;
        }
      } catch (e) {
        // ignore invalid dates
      }
    }
    
    return true;
  });

  const approvedReceipts = filteredReceipts.filter(r => r.approvalStatus === 'approved');
  const pendingReceipts = receipts.filter(r => r.approvalStatus === 'pending');

  const totalExpenses = approvedReceipts.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
  const isDetailView = selectedReceiptId !== null;
  const selectedReceipt = receipts.find(r => r.id === selectedReceiptId);

  // Analytics Data
  const expensesByCategory = useMemo(() => {
    const data: Record<string, number> = {};
    approvedReceipts.forEach(r => {
      const cat = r.category || 'Uncategorized';
      data[cat] = (data[cat] || 0) + (Number(r.total) || 0);
    });
    return Object.entries(data).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [approvedReceipts]);

  const expensesByEmployee = useMemo(() => {
    const data: Record<string, number> = {};
    approvedReceipts.forEach(r => {
      const emp = r.employeeName || 'Unknown';
      data[emp] = (data[emp] || 0) + (Number(r.total) || 0);
    });
    return Object.entries(data).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [approvedReceipts]);

  const expensesOverTime = useMemo(() => {
    const data: Record<string, number> = {};
    approvedReceipts.forEach(r => {
      if (!r.date) return;
      try {
        // Assuming date is YYYY-MM-DD or similar parsable format
        const dateObj = new Date(r.date);
        if (isNaN(dateObj.getTime())) return;
        const month = format(dateObj, 'MMM yyyy');
        data[month] = (data[month] || 0) + (Number(r.total) || 0);
      } catch (e) {
        // ignore invalid dates
      }
    });
    // Sort chronologically (simple approach: sort by parsing the month string back, or just rely on insertion order if we sort receipts first)
    // Since receipts are sorted newest first, let's reverse to get chronological
    return Object.entries(data).map(([date, total]) => ({ date, total })).reverse();
  }, [approvedReceipts]);

  const COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 font-sans pb-safe transition-colors">
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-20 pt-safe transition-colors">
        <div className="px-4 h-14 flex items-center justify-between">
          {isDetailView ? (
            <button onClick={() => setSelectedReceiptId(null)} className="flex items-center gap-1 p-2 -ml-2 text-indigo-600 dark:text-indigo-400 font-medium">
              <ChevronLeft className="w-6 h-6" />
              {t('dashboard.back')}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-indigo-600 rounded-lg text-white">
                <Building className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">{userData?.role === 'manager' ? 'Manager Dashboard' : t('dashboard.admin')}</h1>
            </div>
          )}
          <div className="flex items-center gap-2">
            {!isDetailView && (
              <>
                <button onClick={() => setIsPricingOpen(true)} className="p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-full">
                  <CreditCard className="w-5 h-5" />
                </button>
                <button onClick={() => setIsSettingsOpen(true)} className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full">
                  <Settings className="w-5 h-5" />
                </button>
              </>
            )}
            <button onClick={() => auth.signOut()} className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        {!isDetailView && (
          <div className="flex px-4 gap-6 border-t border-gray-100 dark:border-gray-800 overflow-x-auto scrollbar-hide">
            <button 
              onClick={() => setActiveTab('receipts')}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'receipts' ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}
            >
              {t('dashboard.expenses')}
            </button>
            <button 
              onClick={() => setActiveTab('approvals')}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1 ${activeTab === 'approvals' ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}
            >
              {t('dashboard.approvals')}
              {pendingReceipts.length > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                  {pendingReceipts.length}
                </span>
              )}
            </button>
            <button 
              onClick={() => setActiveTab('analytics')}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'analytics' ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}
            >
              {t('dashboard.analytics')}
            </button>
            {userData?.role === 'owner' && (
              <button 
                onClick={() => setActiveTab('team')}
                className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'team' ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}
              >
                {t('dashboard.team')}
              </button>
            )}
          </div>
        )}
      </header>

      <main className="p-4 pb-32">
        {isDetailView && selectedReceipt ? (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            {selectedReceipt.status === 'processing' && (
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-12 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-8 h-8 text-indigo-600 dark:text-indigo-400 animate-spin mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">{t('dashboard.analyzing')}</h3>
              </div>
            )}
            {selectedReceipt.status === 'error' && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 rounded-2xl p-8 text-center">
                <AlertCircle className="w-12 h-12 text-red-500 dark:text-red-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-red-900 dark:text-red-400">{t('dashboard.analysisFailed')}</h3>
                <p className="text-red-700 dark:text-red-300 mt-2">{selectedReceipt.error}</p>
              </div>
            )}
            {selectedReceipt.status === 'done' && (
              <ReceiptDisplay
                data={selectedReceipt}
                onSave={(updatedData) => handleUpdateReceipt(selectedReceipt.id, updatedData)}
              />
            )}
            {selectedReceipt.preview && (
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-4">
                <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-4">{t('dashboard.originalImage')}</h3>
                <img 
                  src={selectedReceipt.preview} 
                  alt="Original" 
                  className="w-full h-auto rounded-lg border border-gray-100 dark:border-gray-800 cursor-pointer hover:opacity-90 transition-opacity" 
                  onClick={() => setIsImageModalOpen(true)}
                />
              </div>
            )}
            <button
              onClick={(e) => removeReceipt(selectedReceipt.id, e)}
              className="w-full flex items-center justify-center gap-2 bg-red-50 text-red-600 px-6 py-3 rounded-xl font-semibold hover:bg-red-100 transition-all"
            >
              <Trash2 className="w-5 h-5" /> {t('dashboard.deleteReceipt')}
            </button>
          </motion.div>
        ) : activeTab === 'receipts' ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            {/* Stats */}
            <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
              <div className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('dashboard.totalExpenses')}</div>
              <div className="text-4xl font-bold text-gray-900 dark:text-white mt-1">{currencySymbol}{totalExpenses.toFixed(2)}</div>
            </div>

            {/* Filters */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input 
                  type="text" 
                  placeholder={t('dashboard.searchMerchants')} 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide">
                <select 
                  value={dateRange} 
                  onChange={(e) => setDateRange(e.target.value)}
                  className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 py-2 px-4 rounded-full text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none flex-shrink-0"
                >
                  <option value="all">{t('dashboard.allTime')}</option>
                  <option value="thisMonth">{t('dashboard.thisMonth')}</option>
                  <option value="lastMonth">{t('dashboard.lastMonth')}</option>
                  <option value="thisYear">{t('dashboard.thisYear')}</option>
                </select>
                <select 
                  value={filterEmployee} 
                  onChange={(e) => setFilterEmployee(e.target.value)}
                  className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 py-2 px-4 rounded-full text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none flex-shrink-0"
                >
                  <option value="all">{t('dashboard.allEmployees')}</option>
                  {employees.filter(e => e.role === 'employee').map(emp => (
                    <option key={emp.id} value={emp.uid}>{emp.name}</option>
                  ))}
                </select>
                <select 
                  value={filterCategory} 
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 py-2 px-4 rounded-full text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none flex-shrink-0"
                >
                  <option value="all">{t('dashboard.allCategories')}</option>
                  {categories.map((cat: any) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* List */}
            <div className="space-y-3">
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-semibold text-gray-900 dark:text-white">{t('dashboard.transactions')}</h3>
                <div className="flex gap-3">
                  <button onClick={exportToExcel} className="text-sm text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1 hover:text-indigo-700 dark:hover:text-indigo-300">
                    <FileSpreadsheet className="w-4 h-4" /> Excel
                  </button>
                  <button onClick={exportToPDF} className="text-sm text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1 hover:text-indigo-700 dark:hover:text-indigo-300">
                    <FileText className="w-4 h-4" /> PDF
                  </button>
                </div>
              </div>
              {filteredReceipts.length === 0 ? (
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">{t('dashboard.noReceipts')}</div>
              ) : (
                filteredReceipts.map(receipt => (
                  <div 
                    key={receipt.id} 
                    onClick={() => setSelectedReceiptId(receipt.id)}
                    className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 flex justify-between items-center cursor-pointer active:scale-[0.98] transition-all"
                  >
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white">{receipt.merchant || 'Unknown'}</p>
                      <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                        {receipt.employeeName} • {receipt.date}
                      </div>
                      {receipt.category && (
                        <span className="inline-block mt-2 px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 text-xs rounded-md font-medium">
                          {receipt.category}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-gray-900 dark:text-white">{currencySymbol}{Number(receipt.total || 0).toFixed(2)}</div>
                      <div className={`text-xs mt-1 font-medium flex items-center justify-end gap-1 ${receipt.status === 'done' ? 'text-gray-500 dark:text-gray-400' : receipt.status === 'processing' ? 'text-indigo-600 dark:text-indigo-400' : 'text-orange-500 dark:text-orange-400'}`}>
                        {receipt.status === 'processing' && <Loader2 className="w-3 h-3 animate-spin" />}
                        {receipt.status === 'done' ? (
                          <>
                            {receipt.approvalStatus === 'unsubmitted' && <span className="bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-md">{t('dashboard.draft')}</span>}
                            {receipt.approvalStatus === 'pending' && <span className="text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded-md flex items-center gap-1"><Clock className="w-3 h-3" /> {t('dashboard.pending')}</span>}
                            {receipt.approvalStatus === 'approved' && <span className="text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-2 py-0.5 rounded-md flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {t('dashboard.approved')}</span>}
                            {receipt.approvalStatus === 'rejected' && <span className="text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-2 py-0.5 rounded-md flex items-center gap-1"><XCircle className="w-3 h-3" /> {t('dashboard.rejected')}</span>}
                          </>
                        ) : (
                          receipt.status
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        ) : activeTab === 'approvals' ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">{t('dashboard.pendingApprovals')}</h2>
            {pendingReceipts.length === 0 ? (
              <div className="text-center py-12 text-gray-500 dark:text-gray-400">{t('dashboard.noPendingApprovals')}</div>
            ) : (
              <div className="space-y-4">
                {pendingReceipts.map(receipt => (
                  <div 
                    key={receipt.id} 
                    onClick={() => setSelectedReceiptId(receipt.id)}
                    className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 cursor-pointer active:scale-[0.98] transition-all"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="font-bold text-gray-900 dark:text-white text-lg">{receipt.merchant || 'Unknown'}</p>
                        <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                          {receipt.employeeName} • {receipt.date}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-gray-900 dark:text-white text-xl">{currencySymbol}{Number(receipt.total || 0).toFixed(2)}</div>
                        <span className="inline-block mt-1 px-2 py-1 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 text-xs rounded-md font-medium flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {t('dashboard.pending')}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                      <button
                        onClick={(e) => handleApprove(receipt.id, e)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" /> {t('dashboard.approve')}
                      </button>
                      <button
                        onClick={(e) => handleReject(receipt.id, e)}
                        className="flex-1 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 py-2 rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                      >
                        <XCircle className="w-4 h-4" /> {t('dashboard.reject')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        ) : activeTab === 'analytics' ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-indigo-600 dark:text-indigo-400" /> {t('dashboard.analytics')}
            </h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Expenses Over Time */}
              <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 col-span-1 lg:col-span-2">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">{t('dashboard.expensesOverTime')}</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={expensesOverTime}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151" opacity={0.2} />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} tickFormatter={(val) => `${currencySymbol}${val}`} dx={-10} />
                      <Tooltip 
                        cursor={{ fill: '#f3f4f6', opacity: 0.4 }}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        formatter={(value: number) => [`${currencySymbol}${value.toFixed(2)}`, 'Total']}
                      />
                      <Bar dataKey="total" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={50} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Expenses by Category */}
              <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">{t('dashboard.byCategory')}</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expensesByCategory}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {expensesByCategory.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => [`${currencySymbol}${value.toFixed(2)}`, 'Total']}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Expenses by Employee */}
              <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">{t('dashboard.byEmployee')}</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={expensesByEmployee} layout="vertical" margin={{ top: 0, right: 0, left: 40, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#374151" opacity={0.2} />
                      <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} tickFormatter={(val) => `${currencySymbol}${val}`} />
                      <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} />
                      <Tooltip 
                        cursor={{ fill: '#f3f4f6', opacity: 0.4 }}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        formatter={(value: number) => [`${currencySymbol}${value.toFixed(2)}`, 'Total']}
                      />
                      <Bar dataKey="value" fill="#06b6d4" radius={[0, 4, 4, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
            {/* Invite Form */}
            <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
              <h3 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Mail className="w-5 h-5 text-indigo-600 dark:text-indigo-400" /> {t('dashboard.inviteEmployee')}
              </h3>
              <form onSubmit={handleInvite} className="flex gap-2">
                <input 
                  type="email" 
                  required
                  placeholder={t('dashboard.employeeEmailPlaceholder')} 
                  value={newInviteEmail}
                  onChange={(e) => setNewInviteEmail(e.target.value)}
                  className="flex-1 px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <select
                  value={newInviteRole}
                  onChange={(e) => setNewInviteRole(e.target.value)}
                  className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="employee">Employee</option>
                  <option value="manager">Manager</option>
                </select>
                <button 
                  type="submit" 
                  disabled={isInviting || !newInviteEmail}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" /> {t('dashboard.add')}
                </button>
              </form>
            </div>

            {/* Active Employees */}
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <Users className="w-5 h-5 text-gray-500 dark:text-gray-400" /> {t('dashboard.activeTeam')}
              </h3>
              <div className="space-y-2">
                {employees.map(emp => (
                  <div key={emp.id} className="bg-white dark:bg-gray-900 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 flex justify-between items-center">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{emp.name}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{emp.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {emp.role === 'employee' && (
                        <button 
                          onClick={() => setSelectedEmployeeForBudget(emp)}
                          className="flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-2 py-1 rounded-md hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors"
                        >
                          <DollarSign className="w-3 h-3" />
                          {emp.monthlyBudget ? `${currencySymbol}${emp.monthlyBudget}/mo` : 'Set Budget'}
                        </button>
                      )}
                      <span className={`text-xs font-bold px-2 py-1 rounded-full uppercase tracking-wide ${emp.role === 'owner' ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}>
                        {emp.role}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pending Invites */}
            {invitations.length > 0 && (
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-3">{t('dashboard.pendingInvitations')}</h3>
                <div className="space-y-2">
                  {invitations.map(inv => (
                    <div key={inv.id} className="bg-white dark:bg-gray-900 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 flex justify-between items-center">
                      <p className="text-sm text-gray-600 dark:text-gray-400">{inv.email}</p>
                      <button 
                        onClick={() => cancelInvite(inv.id)}
                        className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </main>

      {!isDetailView && (
        <div className="fixed bottom-8 left-0 right-0 flex justify-center z-30 pb-safe pointer-events-none">
          <div className="pointer-events-auto">
            <ImageUploader onImageSelect={handleImageSelect} />
          </div>
        </div>
      )}

      <PricingModal isOpen={isPricingOpen} onClose={() => setIsPricingOpen(false)} />
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} userRole={userData?.role} company={company} />
      <EmployeeBudgetModal 
        isOpen={selectedEmployeeForBudget !== null} 
        onClose={() => setSelectedEmployeeForBudget(null)} 
        onSubmit={handleSetBudget} 
        employee={selectedEmployeeForBudget} 
        currencySymbol={currencySymbol} 
      />
      {selectedReceipt?.preview && (
        <ImageModal 
          isOpen={isImageModalOpen} 
          onClose={() => setIsImageModalOpen(false)} 
          imageUrl={selectedReceipt.preview} 
        />
      )}
    </div>
  );
}
