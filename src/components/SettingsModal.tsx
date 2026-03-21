import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Moon, Sun, Monitor, Globe, AlertTriangle, Trash2, DollarSign, Tag, Navigation, Plus } from 'lucide-react';
import { collection, getDocs, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useTranslation } from '../i18n';
import toast from 'react-hot-toast';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRole?: string;
  company?: any;
}

type Theme = 'light' | 'dark' | 'system';
type Language = 'en' | 'ro' | 'es' | 'fr' | 'de';
type Currency = 'USD' | 'EUR' | 'GBP' | 'RON';

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ro', name: 'Romanian' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
];

const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'RON', symbol: 'lei', name: 'Romanian Leu' },
];

export function SettingsModal({ isOpen, onClose, userRole, company }: SettingsModalProps) {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem('theme') as Theme) || 'system';
  });
  const [language, setLanguage] = useState<Language>(() => {
    return (localStorage.getItem('language') as Language) || 'en';
  });
  const [isDeleting, setIsDeleting] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [mileageRate, setMileageRate] = useState(company?.mileageRate || 0.5);

  useEffect(() => {
    if (company?.mileageRate) {
      setMileageRate(company.mileageRate);
    }
  }, [company?.mileageRate]);

  useEffect(() => {
    localStorage.setItem('theme', theme);
    
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.add(systemTheme);
    } else {
      root.classList.add(theme);
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('language', language);
  }, [language]);

  const handleDeleteAllUsers = async () => {
    if (!window.confirm("Are you sure you want to delete ALL users from the database? This action cannot be undone and will break the application for everyone.")) {
      return;
    }
    
    setIsDeleting(true);
    try {
      const usersSnapshot = await getDocs(collection(db, 'users'));
      const deletePromises = usersSnapshot.docs.map(userDoc => deleteDoc(doc(db, 'users', userDoc.id)));
      await Promise.all(deletePromises);
      toast.success("All users have been deleted from Firestore.");
    } catch (error) {
      console.error("Error deleting users:", error);
      toast.error("Failed to delete users. Check console for details.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCurrencyChange = async (newCurrency: Currency) => {
    if (!company?.id) return;
    try {
      await updateDoc(doc(db, 'companies', company.id), { currency: newCurrency });
      toast.success(t('settings.currencyUpdated') || 'Currency updated successfully');
    } catch (error) {
      console.error("Error updating currency:", error);
      toast.error("Failed to update currency");
    }
  };

  const handleAddCategory = async () => {
    if (!company?.id || !newCategory.trim()) return;
    try {
      const currentCategories = company.categories || ['Travel', 'Meals', 'Office Supplies', 'Software', 'Other'];
      if (currentCategories.includes(newCategory.trim())) {
        toast.error('Category already exists');
        return;
      }
      await updateDoc(doc(db, 'companies', company.id), {
        categories: [...currentCategories, newCategory.trim()]
      });
      setNewCategory('');
      toast.success('Category added');
    } catch (error) {
      console.error("Error adding category:", error);
      toast.error("Failed to add category");
    }
  };

  const handleRemoveCategory = async (categoryToRemove: string) => {
    if (!company?.id) return;
    try {
      const currentCategories = company.categories || ['Travel', 'Meals', 'Office Supplies', 'Software', 'Other'];
      await updateDoc(doc(db, 'companies', company.id), {
        categories: currentCategories.filter((c: string) => c !== categoryToRemove)
      });
      toast.success('Category removed');
    } catch (error) {
      console.error("Error removing category:", error);
      toast.error("Failed to remove category");
    }
  };

  const handleUpdateMileageRate = async () => {
    if (!company?.id) return;
    try {
      await updateDoc(doc(db, 'companies', company.id), { mileageRate });
      toast.success('Mileage rate updated');
    } catch (error) {
      console.error("Error updating mileage rate:", error);
      toast.error("Failed to update mileage rate");
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="glass-scrim fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="glass-modal rounded-[30px] w-full max-w-md overflow-hidden"
        >
          <div className="flex items-center justify-between p-6 border-b border-white/30 dark:border-white/10">
            <h2 className="text-xl font-headline font-bold text-gray-900 dark:text-white">{t('settings.title')}</h2>
            <button
              onClick={onClose}
              className="glass-icon-button text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-8 max-h-[70vh] overflow-y-auto">
            {/* Theme Selector */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('settings.appearance')}</h3>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => setTheme('light')}
                  className={`flex flex-col items-center justify-center p-4 rounded-[24px] border transition-all ${
                    theme === 'light'
                      ? 'glass-panel-soft border-primary text-primary'
                      : 'glass-button text-gray-600 dark:text-gray-400'
                  }`}
                >
                  <Sun className="w-6 h-6 mb-2" />
                  <span className="text-sm font-medium">{t('settings.light')}</span>
                </button>
                <button
                  onClick={() => setTheme('dark')}
                  className={`flex flex-col items-center justify-center p-4 rounded-[24px] border transition-all ${
                    theme === 'dark'
                      ? 'glass-panel-soft border-primary text-primary'
                      : 'glass-button text-gray-600 dark:text-gray-400'
                  }`}
                >
                  <Moon className="w-6 h-6 mb-2" />
                  <span className="text-sm font-medium">{t('settings.dark')}</span>
                </button>
                <button
                  onClick={() => setTheme('system')}
                  className={`flex flex-col items-center justify-center p-4 rounded-[24px] border transition-all ${
                    theme === 'system'
                      ? 'glass-panel-soft border-primary text-primary'
                      : 'glass-button text-gray-600 dark:text-gray-400'
                  }`}
                >
                  <Monitor className="w-6 h-6 mb-2" />
                  <span className="text-sm font-medium">{t('settings.system')}</span>
                </button>
              </div>
            </div>

            {/* Language Selector */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('settings.language')}</h3>
              <div className="relative">
                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="glass-select w-full pl-10 pr-4 py-3 appearance-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Currency Selector */}
            {userRole === 'owner' && company && (
              <div className="space-y-4">
                <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('settings.currency') || 'Currency'}</h3>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <select
                    value={company.currency || 'USD'}
                    onChange={(e) => handleCurrencyChange(e.target.value as Currency)}
                    className="glass-select w-full pl-10 pr-4 py-3 appearance-none"
                  >
                    {CURRENCIES.map((curr) => (
                      <option key={curr.code} value={curr.code}>
                        {curr.name} ({curr.symbol})
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
            )}

            {/* Custom Categories */}
            {userRole === 'owner' && company && (
              <div className="space-y-4 pt-6 border-t border-white/30 dark:border-white/10">
                <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide flex items-center gap-2">
                  <Tag className="w-4 h-4" /> Custom Categories
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="New category name"
                    className="glass-input flex-1 px-3 py-2"
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
                  />
                  <button
                    onClick={handleAddCategory}
                    className="glass-button-primary p-2 rounded-2xl"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(company.categories || ['Travel', 'Meals', 'Office Supplies', 'Software', 'Other']).map((cat: string) => (
                    <span key={cat} className="glass-chip inline-flex items-center gap-1 px-3 py-1 text-sm text-gray-700 dark:text-gray-300">
                      {cat}
                      <button onClick={() => handleRemoveCategory(cat)} className="text-gray-400 hover:text-red-500">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Mileage Rate */}
            {userRole === 'owner' && company && (
              <div className="space-y-4 pt-6 border-t border-white/30 dark:border-white/10">
                <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide flex items-center gap-2">
                  <Navigation className="w-4 h-4" /> Mileage Reimbursement Rate
                </h3>
                <div className="flex gap-2 items-center">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">{company.currency === 'EUR' ? '€' : company.currency === 'GBP' ? '£' : company.currency === 'RON' ? 'lei' : '$'}</span>
                    <input
                      type="number"
                      step="0.01"
                      value={mileageRate}
                      onChange={(e) => setMileageRate(parseFloat(e.target.value))}
                      className="glass-input w-full pl-8 pr-4 py-2"
                    />
                  </div>
                  <span className="text-gray-500 dark:text-gray-400 text-sm">per mile/km</span>
                  <button
                    onClick={handleUpdateMileageRate}
                    className="glass-button-primary px-4 py-2 text-sm"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            {/* Danger Zone */}
            {userRole === 'owner' && (
              <div className="space-y-4 pt-6 border-t border-white/30 dark:border-white/10">
                <h3 className="text-sm font-medium text-red-500 uppercase tracking-wide flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> {t('settings.dangerZone')}
                </h3>
                <div className="glass-alert glass-alert-danger rounded-[24px] p-4">
                  <p className="text-sm text-red-800 dark:text-red-400 mb-4">
                    {t('settings.deleteAllUsersDesc')}
                  </p>
                  <button
                    onClick={handleDeleteAllUsers}
                    disabled={isDeleting}
                    className="glass-button-danger w-full px-4 py-2.5 disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <span className="animate-pulse">{t('settings.deleting')}</span>
                    ) : (
                      <>
                        <Trash2 className="w-4 h-4" /> {t('settings.deleteAllUsers')}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
