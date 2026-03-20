import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Save, DollarSign } from 'lucide-react';
import { useTranslation } from '../i18n';

interface EmployeeBudgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (employeeId: string, budget: number) => void;
  employee: any;
  currencySymbol: string;
}

export function EmployeeBudgetModal({ isOpen, onClose, onSubmit, employee, currencySymbol }: EmployeeBudgetModalProps) {
  const { t } = useTranslation();
  const [budget, setBudget] = useState('');

  useEffect(() => {
    if (employee) {
      setBudget(employee.monthlyBudget ? employee.monthlyBudget.toString() : '');
    }
  }, [employee]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;
    onSubmit(employee.id, parseFloat(budget || '0'));
    onClose();
  };

  if (!isOpen || !employee) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-sm overflow-hidden border border-gray-200 dark:border-gray-800"
        >
          <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Set Budget
            </h2>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Set a monthly expense budget for <strong>{employee.name}</strong>.
              </p>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Monthly Budget ({currencySymbol})</label>
              <input
                type="number"
                step="1"
                min="0"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. 500"
              />
              <p className="text-xs text-gray-500 mt-2">Set to 0 to remove the budget limit.</p>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-3 rounded-xl font-medium transition-colors"
              >
                <Save className="w-5 h-5" /> Save Budget
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
