import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ZoomIn, ZoomOut, RotateCw } from 'lucide-react';

interface ImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
}

export function ImageModal({ isOpen, onClose, imageUrl }: ImageModalProps) {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (isOpen) {
      setScale(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const handleZoomIn = () => setScale(prev => Math.min(prev + 0.5, 4));
  const handleZoomOut = () => setScale(prev => Math.max(prev - 0.5, 0.5));
  const handleRotate = () => setRotation(prev => prev + 90);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      handleZoomIn();
    } else {
      handleZoomOut();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm"
        onClick={onClose}
      >
        <div className="absolute top-4 right-4 flex gap-4 z-50">
          <button onClick={(e) => { e.stopPropagation(); handleZoomOut(); }} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
            <ZoomOut className="w-6 h-6" />
          </button>
          <button onClick={(e) => { e.stopPropagation(); handleZoomIn(); }} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
            <ZoomIn className="w-6 h-6" />
          </button>
          <button onClick={(e) => { e.stopPropagation(); handleRotate(); }} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
            <RotateCw className="w-6 h-6" />
          </button>
          <button onClick={onClose} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div 
          className="w-full h-full flex items-center justify-center overflow-hidden cursor-move"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          onClick={(e) => e.stopPropagation()}
        >
          <motion.img
            ref={imageRef}
            src={imageUrl}
            alt="Receipt Fullscreen"
            className="max-w-full max-h-full object-contain select-none"
            style={{
              x: position.x,
              y: position.y,
              scale: scale,
              rotate: rotation,
              cursor: isDragging ? 'grabbing' : 'grab'
            }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            draggable={false}
          />
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
