import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ReceiptData } from '../services/gemini';
import { Store, Calendar, Tag, ShoppingBag, AlertCircle, Edit2, Save, X, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from '../i18n';

interface ReceiptDisplayProps {
  data: ReceiptData;
  isLoading?: boolean;
  onSave?: (updatedData: ReceiptData) => void;
  currencySymbol?: string;
}

export function ReceiptDisplay({ data, isLoading, onSave, currencySymbol = '$' }: ReceiptDisplayProps) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [editedData, setEditedData] = useState<ReceiptData>(data);

  useEffect(() => {
    setEditedData(data);
  }, [data]);

  const handleSave = () => {
    if (onSave) {
      onSave(editedData);
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedData(data);
    setIsEditing(false);
  };

  const updateField = (field: keyof ReceiptData, value: any) => {
    setEditedData(prev => ({ ...prev, [field]: value }));
  };

  const updateItem = (index: number, field: 'name' | 'price', value: string) => {
    const newItems = [...(editedData.items || [])];
    newItems[index] = { ...newItems[index], [field]: value };
    setEditedData(prev => ({ ...prev, items: newItems }));
  };

  const deleteItem = (index: number) => {
    const newItems = [...(editedData.items || [])].filter((_, i) => i !== index);
    setEditedData(prev => ({ ...prev, items: newItems }));
  };

  const addItem = () => {
    setEditedData(prev => ({
      ...prev,
      items: [...(prev.items || []), { name: t('receipt.newItem'), price: '0.00' }]
    }));
  };

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 bg-gray-200 dark:bg-gray-800 rounded w-3/4"></div>
        <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/2"></div>
        <div className="space-y-2">
          <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded"></div>
        </div>
      </div>
    );
  }

  if (data.error) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 rounded-xl p-6 flex items-start gap-4"
      >
        <AlertCircle className="w-6 h-6 text-red-500 dark:text-red-400 flex-shrink-0 mt-1" />
        <div>
          <h3 className="text-lg font-medium text-red-900 dark:text-red-400">{t('receipt.couldNotAnalyze')}</h3>
          <p className="text-red-700 dark:text-red-300 mt-1">{data.error}</p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 overflow-hidden relative group transition-colors"
    >
      {/* Edit Toggle */}
      {!isEditing && onSave && (
        <button
          onClick={() => setIsEditing(true)}
          className="absolute top-4 right-4 p-2 text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100 z-10"
          title={t('receipt.editReceipt')}
        >
          <span className="material-symbols-outlined text-xl">edit</span>
        </button>
      )}

      {/* Header */}
      <div className="bg-surface-container-low p-6">
        {isEditing ? (
          <div className="space-y-4">
            <div className="flex justify-between items-start gap-4">
              <div className="flex-1 space-y-2">
                <label className="block text-xs font-label uppercase tracking-widest font-bold text-secondary">{t('receipt.merchant')}</label>
                <input
                  type="text"
                  value={editedData.merchant}
                  onChange={(e) => updateField('merchant', e.target.value)}
                  className="w-full px-0 py-2 bg-transparent border-0 border-b-2 border-outline-variant text-on-surface focus:ring-0 focus:border-primary transition-colors font-bold"
                />
              </div>
              <div className="w-1/3 space-y-2">
                <label className="block text-xs font-label uppercase tracking-widest font-bold text-secondary">{t('receipt.total')}</label>
                <input
                  type="text"
                  value={editedData.total}
                  onChange={(e) => updateField('total', e.target.value)}
                  className="w-full px-0 py-2 bg-transparent border-0 border-b-2 border-outline-variant text-on-surface focus:ring-0 focus:border-primary transition-colors font-bold text-right"
                />
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-1/3 space-y-2">
                <label className="block text-xs font-label uppercase tracking-widest font-bold text-secondary">{t('receipt.tax')}</label>
                <input
                  type="text"
                  value={editedData.tax || ''}
                  onChange={(e) => updateField('tax', e.target.value)}
                  className="w-full px-0 py-2 bg-transparent border-0 border-b-2 border-outline-variant text-on-surface focus:ring-0 focus:border-primary transition-colors text-right"
                />
              </div>
              <div className="flex-1 space-y-2">
                <label className="block text-xs font-label uppercase tracking-widest font-bold text-secondary">{t('receipt.date')}</label>
                <input
                  type="text"
                  value={editedData.date}
                  onChange={(e) => updateField('date', e.target.value)}
                  className="w-full px-0 py-2 bg-transparent border-0 border-b-2 border-outline-variant text-on-surface focus:ring-0 focus:border-primary transition-colors"
                />
              </div>
              <div className="flex-1 space-y-2">
                <label className="block text-xs font-label uppercase tracking-widest font-bold text-secondary">{t('receipt.category')}</label>
                <input
                  type="text"
                  value={editedData.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  className="w-full px-0 py-2 bg-transparent border-0 border-b-2 border-outline-variant text-on-surface focus:ring-0 focus:border-primary transition-colors"
                />
              </div>
            </div>
             <div className="space-y-2">
                <label className="block text-xs font-label uppercase tracking-widest font-bold text-secondary">{t('receipt.summary')}</label>
                <textarea
                  value={editedData.summary}
                  onChange={(e) => updateField('summary', e.target.value)}
                  className="w-full px-0 py-2 bg-transparent border-0 border-b-2 border-outline-variant text-on-surface focus:ring-0 focus:border-primary transition-colors text-sm"
                  rows={2}
                />
              </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-2xl font-headline font-bold text-on-surface flex items-center gap-2">
                <span className="truncate">{data.merchant || t('receipt.unknownMerchant')}</span>
              </h2>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-on-surface-variant">
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">calendar_today</span>
                  {data.date || t('receipt.unknownDate')}
                </span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">sell</span>
                  {data.category || t('receipt.uncategorized')}
                </span>
              </div>
            </div>
            <div className="pt-6 mt-2 border-t border-outline-variant/20 flex justify-between items-end">
              <div>
                <div className="text-xs font-label uppercase tracking-widest font-bold text-secondary mb-1">{t('receipt.total')}</div>
                <div className="text-4xl font-headline font-bold text-primary">
                  {currencySymbol}{data.total || "0.00"}
                </div>
              </div>
              {data.tax && (
                <div className="text-right">
                  <div className="text-[10px] font-label uppercase tracking-widest font-bold text-secondary mb-1">{t('receipt.taxIncluded')}</div>
                  <div className="text-lg font-bold text-on-surface-variant">
                    {currencySymbol}{data.tax}
                  </div>
                </div>
              )}
            </div>
            {data.summary && (
              <div className="mt-4 p-4 bg-surface-container rounded-lg text-sm text-on-surface-variant border-l-2 border-primary">
                {data.summary}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Items List */}
      <div className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xs font-label uppercase tracking-widest font-bold text-secondary flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">shopping_bag</span>
            {t('receipt.items')} ({editedData.items?.length || 0})
          </h3>
          {isEditing && (
            <button 
              onClick={addItem}
              className="text-xs flex items-center gap-1 text-primary hover:text-primary-container font-bold uppercase tracking-wider"
            >
              <span className="material-symbols-outlined text-sm">add</span> {t('receipt.addItem')}
            </button>
          )}
        </div>
        
        <div className="space-y-2">
          {(editedData.items && editedData.items.length > 0) ? (
            editedData.items.map((item, index) => (
              <div 
                key={index} 
                className={`flex justify-between items-center py-3 border-b border-outline-variant/10 last:border-0 ${!isEditing && 'hover:bg-surface-container-low px-3 -mx-3 rounded-lg transition-colors'}`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-3 w-full">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => updateItem(index, 'name', e.target.value)}
                      className="flex-1 px-0 py-1 bg-transparent border-0 border-b border-outline-variant text-on-surface text-sm focus:ring-0 focus:border-primary"
                      placeholder={t('receipt.itemName')}
                    />
                    <input
                      type="text"
                      value={item.price}
                      onChange={(e) => updateItem(index, 'price', e.target.value)}
                      className="w-24 px-0 py-1 bg-transparent border-0 border-b border-outline-variant text-on-surface text-sm focus:ring-0 focus:border-primary text-right font-mono"
                      placeholder={t('receipt.price')}
                    />
                    <button 
                      onClick={() => deleteItem(index)}
                      className="p-1.5 text-error hover:bg-error-container rounded-md transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="text-on-surface font-medium text-sm">{item.name}</span>
                    <span className="text-on-surface font-mono font-bold">{currencySymbol}{item.price}</span>
                  </>
                )}
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-secondary italic text-sm">
              {t('receipt.noItems')}
            </div>
          )}
        </div>

        {/* Edit Actions */}
        {isEditing && (
          <div className="mt-8 flex justify-end gap-3 pt-6 border-t border-outline-variant/20">
            <button
              onClick={handleCancel}
              className="px-5 py-2.5 text-secondary hover:bg-surface-container-low rounded-lg font-bold text-sm flex items-center gap-2 transition-colors"
            >
              <span className="material-symbols-outlined text-sm">close</span>
              {t('receipt.cancel')}
            </button>
            <button
              onClick={handleSave}
              className="px-5 py-2.5 bg-primary text-on-primary hover:bg-primary-container rounded-lg font-bold text-sm flex items-center gap-2 shadow-sm transition-colors"
            >
              <span className="material-symbols-outlined text-sm">save</span>
              {t('receipt.saveChanges')}
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
