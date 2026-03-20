import React, { useCallback } from 'react';
import { Camera } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from '../i18n';

interface ImageUploaderProps {
  onImageSelect: (files: File[]) => void;
  className?: string;
}

export function ImageUploader({ onImageSelect, className }: ImageUploaderProps) {
  const { t } = useTranslation();
  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? (Array.from(e.target.files) as File[]) : [];
    if (files.length > 0) {
      onImageSelect(files);
    }
    // Reset input so the same file can be selected again if needed
    e.target.value = '';
  }, [onImageSelect]);

  return (
    <div className={className}>
      <input
        id="camera-upload"
        type="file"
        className="hidden"
        accept="image/*"
        multiple
        onChange={handleFileChange}
      />
      
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={() => document.getElementById('camera-upload')?.click()}
        className="flex items-center gap-3 bg-indigo-600 text-white px-6 py-4 rounded-full shadow-xl shadow-indigo-600/30 font-semibold transition-transform"
      >
        <Camera className="w-6 h-6" />
        <span className="text-lg">{t('dashboard.scanReceipt')}</span>
      </motion.button>
    </div>
  );
}
