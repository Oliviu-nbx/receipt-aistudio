import React, { useState, useEffect } from 'react';
import { ImageUploader } from './ImageUploader';
import { ReceiptDisplay } from './ReceiptDisplay';
import { analyzeReceipt, ReceiptData } from '../services/gemini';
import { auth, db } from '../firebase';
import { collection, doc, setDoc, onSnapshot, query, where, deleteDoc } from 'firebase/firestore';
import { Loader2, Trash2, ScanLine, AlertCircle, ChevronLeft, LogOut, Settings, Send, CheckCircle2, XCircle, Clock, FileText, Navigation, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { SettingsModal } from './SettingsModal';
import { ImageModal } from './ImageModal';
import { ManualEntryModal } from './ManualEntryModal';
import { MileageModal } from './MileageModal';
import { useTranslation } from '../i18n';
import toast from 'react-hot-toast';

interface EmployeeDashboardProps {
  user: any;
  userData: any;
}

interface ProcessedReceipt {
  id: string;
  preview?: string; // Local only
  status: 'pending' | 'processing' | 'done' | 'error';
  approvalStatus?: 'unsubmitted' | 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  data?: ReceiptData;
  error?: string;
}

export function EmployeeDashboard({ user, userData }: EmployeeDashboardProps) {
  const { t } = useTranslation();
  const [receipts, setReceipts] = useState<ProcessedReceipt[]>([]);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isManualEntryOpen, setIsManualEntryOpen] = useState(false);
  const [isMileageOpen, setIsMileageOpen] = useState(false);
  const [company, setCompany] = useState<any>(null);
  const [showActionMenu, setShowActionMenu] = useState(false);

  const currencySymbol = company?.currency === 'EUR' ? '€' : company?.currency === 'GBP' ? '£' : company?.currency === 'RON' ? 'lei' : '$';
  const categories = company?.categories || ['Travel', 'Meals', 'Office Supplies', 'Software', 'Other'];
  const mileageRate = company?.mileageRate || 0.5;

  // Calculate current month's expenses for budget
  const currentMonthExpenses = receipts.reduce((acc, r) => {
    if (r.status === 'done' && r.data && (r.approvalStatus === 'approved' || r.approvalStatus === 'pending')) {
      const receiptDate = new Date(r.data.date || new Date());
      const now = new Date();
      if (receiptDate.getMonth() === now.getMonth() && receiptDate.getFullYear() === now.getFullYear()) {
        return acc + (r.data.total || 0);
      }
    }
    return acc;
  }, 0);

  const budgetLimit = userData?.monthlyBudget || 0;
  const budgetPercentage = budgetLimit > 0 ? Math.min((currentMonthExpenses / budgetLimit) * 100, 100) : 0;
  const isOverBudget = budgetLimit > 0 && currentMonthExpenses > budgetLimit;
  const isNearBudget = budgetLimit > 0 && currentMonthExpenses > budgetLimit * 0.8 && !isOverBudget;

  useEffect(() => {
    if (!userData?.companyId || !user?.uid) return;

    const q = query(
      collection(db, 'receipts'),
      where('companyId', '==', userData.companyId),
      where('employeeId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedReceipts: ProcessedReceipt[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        fetchedReceipts.push({
          id: doc.id,
          status: data.status,
          approvalStatus: data.approvalStatus || 'unsubmitted',
          rejectionReason: data.rejectionReason,
          data: {
            merchant: data.merchant,
            date: data.date,
            category: data.category,
            total: data.total,
            summary: data.summary,
            items: data.items
          }
        });
      });
      // Sort by newest first (assuming we have createdAt, but we can just reverse for now)
      setReceipts(fetchedReceipts.reverse());
    });

    // Fetch Company
    const unsubCompany = onSnapshot(doc(db, 'companies', userData.companyId), (doc) => {
      if (doc.exists()) {
        setCompany({ id: doc.id, ...doc.data() });
      }
    });

    return () => {
      unsubscribe();
      unsubCompany();
    };
  }, [userData?.companyId, user?.uid]);

  const handleImageSelect = async (files: File[]) => {
    for (const file of files) {
      const receiptId = Math.random().toString(36).substring(2, 15);
      
      // Add local placeholder
      setReceipts(prev => [{
        id: receiptId,
        preview: URL.createObjectURL(file),
        status: 'processing'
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
              approvalStatus: 'unsubmitted',
              createdAt: new Date().toISOString()
            });

            // Update local preview state to done
            setReceipts(prev => prev.map(r => r.id === receiptId ? { ...r, status: 'done', approvalStatus: 'unsubmitted', data } : r));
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

  const submitReceipt = async (id: string) => {
    try {
      await setDoc(doc(db, 'receipts', id), {
        approvalStatus: 'pending'
      }, { merge: true });
      toast.success('Receipt submitted for approval');
    } catch (error) {
      console.error("Error submitting receipt", error);
      toast.error('Failed to submit receipt');
    }
  };

  const handleManualEntry = async (data: any) => {
    const receiptId = Math.random().toString(36).substring(2, 15);
    try {
      await setDoc(doc(db, 'receipts', receiptId), {
        id: receiptId,
        companyId: userData.companyId,
        employeeId: user.uid,
        employeeName: userData.name,
        ...data,
        status: 'done',
        approvalStatus: 'unsubmitted',
        createdAt: new Date().toISOString()
      });
      toast.success('Expense added successfully');
      setShowActionMenu(false);
    } catch (error) {
      console.error("Error adding expense:", error);
      toast.error('Failed to add expense');
    }
  };

  const isDetailView = selectedReceiptId !== null;
  const selectedReceipt = receipts.find(r => r.id === selectedReceiptId);

  return (
    <div className="liquid-screen min-h-screen text-on-surface font-body pb-safe transition-colors">
      <header className="glass-toolbar fixed top-4 inset-x-4 max-w-3xl mx-auto flex items-center justify-between px-5 py-3 rounded-[30px] z-50 pt-safe">
        <div className="flex items-center gap-3">
          {isDetailView ? (
            <button onClick={() => setSelectedReceiptId(null)} className="glass-icon-button -ml-1 text-primary">
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
          ) : (
            <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>receipt_long</span>
          )}
          <h1 className="font-headline font-bold text-2xl tracking-tight text-primary dark:text-indigo-100">
            {isDetailView ? t('dashboard.back') : t('dashboard.myReceipts')}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {!isDetailView && (
            <>
              <button onClick={() => setIsSettingsOpen(true)} className="glass-icon-button material-symbols-outlined text-secondary cursor-pointer">
                settings
              </button>
              <button onClick={() => auth.signOut()} className="glass-button px-4 py-2 text-sm text-primary">
                Logout
              </button>
            </>
          )}
          {isDetailView && selectedReceipt && (
            <button onClick={(e) => removeReceipt(selectedReceipt.id, e)} className="glass-icon-button text-error">
              <span className="material-symbols-outlined">delete</span>
            </button>
          )}
        </div>
      </header>

      <main className="relative z-10 pt-32 px-4 sm:px-6 max-w-3xl mx-auto space-y-10 pb-32">
        {!isDetailView ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-10">
            {/* Hero Summary Section */}
            <section className="glass-panel-strong rounded-[32px] p-7 sm:p-8 relative">
              <div className="space-y-2">
                <p className="glass-kicker">Expense Lens</p>
                <h2 className="text-4xl font-headline font-extrabold text-primary leading-tight">Current Portfolio<br/>Expenditure</h2>
              </div>
              
              {/* Overlapping Budget Card */}
              {budgetLimit > 0 && (
                <div className="glass-panel mt-8 rounded-[28px] p-6 border-l-4 border-primary">
                  <div className="flex justify-between items-end mb-4">
                    <div>
                      <h3 className="text-[10px] font-label uppercase tracking-widest font-bold text-secondary">Monthly Budget</h3>
                      <p className="text-3xl font-headline font-bold text-on-surface mt-1">
                        {currencySymbol}{currentMonthExpenses.toFixed(2)} <span className="text-lg font-medium text-outline-variant">/ {currencySymbol}{budgetLimit}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <span className={`text-xs font-bold ${isOverBudget ? 'text-error' : isNearBudget ? 'text-tertiary' : 'text-primary'}`}>
                        {budgetPercentage.toFixed(0)}% Used
                      </span>
                    </div>
                  </div>
                  {/* Progress Bar */}
                  <div className="glass-progress-track w-full h-3">
                    <div 
                      className={`glass-progress-fill h-full transition-all duration-500 ${isOverBudget ? '!bg-error' : isNearBudget ? '!bg-tertiary' : ''}`}
                      style={{ width: `${budgetPercentage}%` }}
                    ></div>
                  </div>
                </div>
              )}
            </section>

            {/* Insights Bento Grid */}
            <section className="grid grid-cols-2 gap-4">
              <div className="glass-panel-soft p-5 rounded-[24px]">
                <span className="material-symbols-outlined text-tertiary mb-2">insights</span>
                <p className="text-xs font-bold text-secondary uppercase tracking-tighter">Avg Daily</p>
                <p className="text-xl font-headline font-bold text-on-surface">
                  {currencySymbol}{(currentMonthExpenses / Math.max(1, new Date().getDate())).toFixed(2)}
                </p>
              </div>
              <div className="glass-panel-soft p-5 rounded-[24px]">
                <span className="material-symbols-outlined text-primary mb-2">distance</span>
                <p className="text-xs font-bold text-secondary uppercase tracking-tighter">Receipts</p>
                <p className="text-xl font-headline font-bold text-on-surface">{receipts.length}</p>
              </div>
            </section>

            {/* Expense List Section */}
            <section className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-headline font-bold text-on-surface">Recent Entries</h3>
              </div>
              
              {receipts.length === 0 ? (
                <div className="glass-empty-state flex flex-col items-center justify-center py-12 text-center space-y-4 rounded-[28px] px-6">
                  <div className="w-16 h-16 glass-panel-soft rounded-full flex items-center justify-center">
                    <span className="material-symbols-outlined text-3xl text-primary">receipt_long</span>
                  </div>
                  <div>
                    <h2 className="text-lg font-headline font-bold text-on-surface">{t('dashboard.noReceipts')}</h2>
                    <p className="text-secondary text-sm mt-1 max-w-[250px] mx-auto">{t('dashboard.tapToScan')}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {receipts.map(receipt => (
                    <div
                      key={receipt.id}
                      onClick={() => setSelectedReceiptId(receipt.id)}
                      className="glass-list-item p-5 rounded-[24px] flex items-center justify-between group cursor-pointer"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full glass-panel-soft flex items-center justify-center text-primary shadow-none">
                          {receipt.status === 'processing' ? (
                            <Loader2 className="w-6 h-6 animate-spin" />
                          ) : receipt.status === 'error' ? (
                            <span className="material-symbols-outlined text-error">error</span>
                          ) : receipt.data?.type === 'manual' ? (
                            <span className="material-symbols-outlined">edit_note</span>
                          ) : receipt.data?.type === 'mileage' ? (
                            <span className="material-symbols-outlined">directions_car</span>
                          ) : (
                            <span className="material-symbols-outlined">receipt</span>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-on-surface">
                            {receipt.status === 'processing' ? t('dashboard.processing') : (receipt.data?.merchant || t('dashboard.scanning'))}
                          </p>
                          <p className="text-xs text-on-surface-variant">
                            {receipt.data?.date || '...'} • {receipt.data?.category || '...'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-on-surface">{currencySymbol}{receipt.data?.total?.toFixed(2) || '0.00'}</p>
                        {receipt.approvalStatus === 'approved' && (
                          <span className="inline-block px-2 py-0.5 rounded-sm bg-surface-tint text-on-primary text-[10px] font-bold uppercase tracking-wider mt-1">Approved</span>
                        )}
                        {receipt.approvalStatus === 'pending' && (
                          <span className="inline-block px-2 py-0.5 rounded-sm bg-tertiary-container text-on-tertiary-container text-[10px] font-bold uppercase tracking-wider mt-1">Pending</span>
                        )}
                        {receipt.approvalStatus === 'rejected' && (
                          <span className="inline-block px-2 py-0.5 rounded-sm bg-error-container text-on-error-container text-[10px] font-bold uppercase tracking-wider mt-1">Rejected</span>
                        )}
                        {receipt.approvalStatus === 'unsubmitted' && receipt.status === 'done' && (
                          <span className="inline-block px-2 py-0.5 rounded-sm bg-surface-variant text-on-surface-variant text-[10px] font-bold uppercase tracking-wider mt-1">Draft</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            {selectedReceipt?.status === 'processing' && (
              <div className="glass-panel rounded-[28px] p-12 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
                <h3 className="text-lg font-headline font-medium text-on-surface">{t('dashboard.analyzing')}</h3>
              </div>
            )}
            
            {selectedReceipt?.status === 'error' && (
              <div className="glass-alert glass-alert-danger p-8 text-center">
                <span className="material-symbols-outlined text-5xl mb-4">error</span>
                <h3 className="text-lg font-headline font-medium">{t('dashboard.analysisFailed')}</h3>
                <p className="mt-2 opacity-90">{selectedReceipt.error}</p>
              </div>
            )}

            {selectedReceipt?.status === 'done' && selectedReceipt.data && (
              <div className="space-y-6">
                {selectedReceipt.approvalStatus === 'rejected' && (
                  <div className="glass-alert glass-alert-danger p-4 rounded-[24px] flex items-start gap-3">
                    <span className="material-symbols-outlined shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>error</span>
                    <div className="flex flex-col">
                      <p className="font-bold text-sm font-headline">Rejected</p>
                      <p className="text-xs opacity-90">{selectedReceipt.rejectionReason || t('dashboard.noReasonProvided')}</p>
                    </div>
                  </div>
                )}
                
                {selectedReceipt.preview && (
                  <section className="w-full">
                    <div className="glass-image-frame rounded-[28px] p-4 overflow-hidden group">
                      <div className="relative aspect-[3/4] w-full glass-panel-soft rounded-[24px] overflow-hidden border-2 border-dashed border-outline-variant/30 cursor-pointer" onClick={() => setIsImageModalOpen(true)}>
                        <img 
                          src={selectedReceipt.preview} 
                          alt="Receipt" 
                          className="w-full h-full object-cover"
                        />
                        <div className="glass-chip absolute bottom-4 right-4 px-3 py-1.5 shadow-lg flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm">zoom_in</span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">View Scanned Copy</span>
                        </div>
                      </div>
                    </div>
                  </section>
                )}
                
                <ReceiptDisplay
                  data={selectedReceipt.data}
                  onSave={(updatedData) => handleUpdateReceipt(selectedReceipt.id, updatedData)}
                  currencySymbol={currencySymbol}
                />
                
                {(selectedReceipt.approvalStatus === 'unsubmitted' || selectedReceipt.approvalStatus === 'rejected') && (
                  <div className="glass-floating-bar fixed bottom-0 left-0 w-full px-6 pb-8 pt-4 flex flex-col md:flex-row gap-4 md:justify-end border-t border-white/20 z-[60]">
                    <button
                      onClick={() => submitReceipt(selectedReceipt.id)}
                      className="glass-button-primary w-full md:w-auto px-8 py-3.5"
                    >
                      <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>send</span>
                      {t('dashboard.submitForApproval')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </main>

      {!isDetailView && (
        <>
          <div className="fixed bottom-28 right-6 flex flex-col items-end gap-3 z-50 pointer-events-none">
            <AnimatePresence>
              {showActionMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 20, scale: 0.9 }}
                  className="flex flex-col gap-3 mb-4 pointer-events-auto items-end"
                >
                  <div className="flex items-center gap-3">
                    <span className="glass-chip px-3 py-1 text-xs font-bold text-on-surface">Manual Entry</span>
                    <button onClick={() => { setIsManualEntryOpen(true); setShowActionMenu(false); }} className="glass-icon-button w-10 h-10 rounded-2xl text-secondary">
                      <span className="material-symbols-outlined">edit_note</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="glass-chip px-3 py-1 text-xs font-bold text-on-surface">Mileage</span>
                    <button onClick={() => { setIsMileageOpen(true); setShowActionMenu(false); }} className="glass-icon-button w-10 h-10 rounded-2xl text-secondary">
                      <span className="material-symbols-outlined">directions_car</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="glass-chip px-3 py-1 text-xs font-bold text-on-surface">Scan Receipt</span>
                    <div className="glass-icon-button w-10 h-10 rounded-2xl text-secondary overflow-hidden relative">
                      <span className="material-symbols-outlined absolute pointer-events-none">center_focus_weak</span>
                      <div className="opacity-0 absolute inset-0 w-full h-full">
                        <ImageUploader onImageSelect={(files) => { handleImageSelect(files); setShowActionMenu(false); }} />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          <button 
            onClick={() => setShowActionMenu(!showActionMenu)}
            className={`fixed bottom-6 right-6 w-16 h-16 glass-fab text-on-primary flex items-center justify-center z-[60] active:scale-95 transition-all pointer-events-auto ${showActionMenu ? 'glass-button text-on-surface-variant rotate-45' : 'glass-button-primary'}`}
          >
            <span className="material-symbols-outlined text-3xl font-bold">add</span>
          </button>
        </>
      )}

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} userRole={userData?.role} company={company} />
      <ManualEntryModal isOpen={isManualEntryOpen} onClose={() => setIsManualEntryOpen(false)} onSubmit={handleManualEntry} categories={categories} currencySymbol={currencySymbol} />
      <MileageModal isOpen={isMileageOpen} onClose={() => setIsMileageOpen(false)} onSubmit={handleManualEntry} mileageRate={mileageRate} currencySymbol={currencySymbol} />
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
