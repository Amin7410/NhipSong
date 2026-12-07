import type { PaperStyle } from '../../../domain/index.ts';

export const INK_COLORS = [
  '#3d2f3a', '#f27a9b', '#e5677d', '#f9a03f', '#f6d55c', '#7ccf9a', '#5ab4e5', '#9b8cf2', '#c98a6b', '#ffffff',
];

export const PEN_SIZES = [4, 9, 16, 28];

export const BACKGROUNDS = ['#fffaf5', '#fff0f4', '#f1f8ff', '#f2fbf3', '#fdf6e3', '#f5f0ff'];

export const PAPERS: { value: PaperStyle; label: string }[] = [
  { value: 'plain', label: 'Trơn' },
  { value: 'dots', label: 'Chấm' },
  { value: 'grid', label: 'Ô vuông' },
  { value: 'lines', label: 'Kẻ dòng' },
];

export const STICKER_SETS: { name: string; items: string[] }[] = [
  { name: 'Dễ thương', items: ['🐰', '🐻', '🐱', '🐶', '🐼', '🐨', '🐥', '🦊', '🐸', '🦄', '🐹', '🐧', '🐷', '🐳', '🦋', '🐝'] },
  { name: 'Hoa & trời', items: ['🌷', '🌸', '🌼', '🌻', '🌹', '🍀', '🌿', '🌈', '☀️', '🌙', '⭐', '✨', '☁️', '❄️', '🌊', '🍂'] },
  { name: 'Đồ ăn', items: ['🍓', '🍑', '🍒', '🍰', '🧁', '🍩', '🍪', '🧋', '🍵', '☕', '🍙', '🍉', '🍦', '🍫', '🥐', '🍜'] },
  { name: 'Học & làm', items: ['📚', '✏️', '📝', '📌', '🎓', '💻', '⏰', '📅', '🎒', '🖍️', '📎', '🔖', '💡', '🏆', '✅', '🎯'] },
  { name: 'Cảm xúc', items: ['💖', '💕', '💗', '💌', '🎀', '😊', '🥰', '😴', '🤩', '😤', '🥺', '😎', '💪', '🔥', '🎉', '🫶'] },
];
