import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, Zap, Building, Crown } from 'lucide-react';
import { useTranslation } from '../i18n';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PricingModal({ isOpen, onClose }: PricingModalProps) {
  const { t } = useTranslation();
  if (!isOpen) return null;

  const tiers = [
    {
      name: 'Starter',
      receipts: 100,
      price: 9,
      icon: Zap,
      color: 'bg-blue-100 text-blue-600',
      features: [
        '100 Receipts / month',
        'Basic Data Extraction',
        'Excel Export',
        'Email Support'
      ]
    },
    {
      name: 'Pro',
      receipts: 500,
      price: 29,
      popular: true,
      icon: Building,
      color: 'bg-indigo-100 text-indigo-600',
      features: [
        '500 Receipts / month',
        'Advanced AI Analysis',
        'Excel & Drive Export',
        'Priority Support',
        'Receipt Editing'
      ]
    },
    {
      name: 'Business',
      receipts: 1000,
      price: 49,
      icon: Crown,
      color: 'bg-purple-100 text-purple-600',
      features: [
        '1,000 Receipts / month',
        'Highest Accuracy Model',
        'Bulk Export Tools',
        '24/7 Dedicated Support',
        'API Access'
      ]
    }
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative bg-white rounded-2xl shadow-xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center flex-shrink-0 bg-white dark:bg-gray-900">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t('pricing.title')}</h2>
              <p className="text-gray-500 dark:text-gray-400 mt-1">{t('pricing.subtitle')}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors flex-shrink-0"
            >
              <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            </button>
          </div>

          <div className="p-4 sm:p-8 bg-gray-50/50 dark:bg-gray-950/50 overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {tiers.map((tier) => (
                <div
                  key={tier.name}
                  className={`relative bg-white dark:bg-gray-900 rounded-2xl p-6 border transition-all hover:shadow-lg ${
                    tier.popular ? 'border-indigo-500 dark:border-indigo-400 ring-1 ring-indigo-500 dark:ring-indigo-400 shadow-md' : 'border-gray-200 dark:border-gray-800 shadow-sm'
                  }`}
                >
                  {tier.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 dark:bg-indigo-500 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide">
                      {t('pricing.mostPopular')}
                    </div>
                  )}
                  
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${tier.color.replace('bg-', 'bg-opacity-20 dark:bg-opacity-10 bg-').replace('text-', 'text-opacity-90 dark:text-opacity-100 text-')}`}>
                    <tier.icon className="w-6 h-6" />
                  </div>

                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">{tier.name}</h3>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-gray-900 dark:text-white">${tier.price}</span>
                    <span className="text-gray-500 dark:text-gray-400">/mo</span>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 pb-6 border-b border-gray-100 dark:border-gray-800">
                    {tier.receipts} {t('pricing.receiptsPerMonth')}
                  </p>

                  <ul className="mt-6 space-y-3">
                    {tier.features.map((feature, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm text-gray-600 dark:text-gray-300">
                        <Check className="w-4 h-4 text-green-500 dark:text-green-400 flex-shrink-0 mt-0.5" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <button className={`w-full mt-8 py-2.5 rounded-lg font-medium transition-colors ${
                    tier.popular 
                      ? 'bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600' 
                      : 'bg-gray-900 text-white hover:bg-gray-800 dark:bg-gray-800 dark:hover:bg-gray-700'
                  }`}>
                    {t('pricing.choosePlan')}
                  </button>
                </div>
              ))}
            </div>
          </div>
          
          <div className="p-4 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 text-center text-xs text-gray-500 dark:text-gray-400">
            Prices are estimated based on Gemini API usage costs + operational margins.
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
