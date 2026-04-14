/**
 * Utility for playing notification sounds
 */

const SOUND_URLS = {
  NEW_ORDER: 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3', // Ding sound
  READY_FOR_PICKUP: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3', // Bell sound
};

export const playSound = (type: keyof typeof SOUND_URLS) => {
  try {
    const audio = new Audio(SOUND_URLS[type]);
    audio.play().catch(err => {
      console.warn('Audio playback failed (likely browser policy):', err);
    });
  } catch (error) {
    console.error('Error playing sound:', error);
  }
};
