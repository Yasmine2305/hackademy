import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import { audioPrefs, isUnlocked, sfx, unlock } from '../../services/sound.js';

/**
 * Réglages audio dans l'en-tête : couper tout, volume de la musique, volume des effets,
 * et revoir le prologue. Le petit égaliseur animé montre que la musique joue.
 */
export default function SoundPanel() {
  const { playCine } = useGame();
  const [p, setP] = useState(audioPrefs.get());
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => audioPrefs.subscribe(setP), []);

  // fermer en cliquant ailleurs ou avec Échap
  useEffect(() => {
    if (!open) return undefined;
    const out = (e) => !box.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', out);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const on = !p.mute;
  const slider = (key, label) => (
    <label className="sp-row">
      <span>{label}</span>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={p[key]}
        onChange={(e) => audioPrefs.set({ [key]: Number(e.target.value), mute: false })}
        onPointerUp={() => key === 'sfx' && sfx.play('byte')}
        aria-label={`Volume ${label}`}
      />
      <b>{Math.round(p[key] * 100)}</b>
    </label>
  );

  return (
    <div className="sp" ref={box}>
      <button
        type="button"
        className={`snd${on ? ' on' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          unlock();
          setOpen((o) => !o);
        }}
        title="Réglages du son"
      >
        <span className={`eq${on && p.music > 0 && isUnlocked() ? ' live' : ''}`} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="lbl">{on ? 'son' : 'muet'}</span>
        <span className="sr">Réglages du son</span>
      </button>
      {open && (
        <div className="sp-pop" role="dialog" aria-label="Réglages du son">
          <div className="sp-head">
            <b>audio</b>
            <button
              type="button"
              className={`chip${on ? ' on' : ''}`}
              aria-pressed={on}
              onClick={() => {
                unlock();
                audioPrefs.set({ mute: on });
              }}
            >
              {on ? 'activé' : 'coupé'}
            </button>
          </div>
          {slider('music', 'musique')}
          {slider('sfx', 'effets')}
          <p className="sp-tip">🎧 Casque conseillé. La musique s’adapte à ce que vous faites.</p>
          <button
            type="button"
            className="btn sm"
            style={{ width: '100%' }}
            onClick={() => {
              setOpen(false);
              playCine('prologue');
            }}
          >
            Revoir le prologue
          </button>
        </div>
      )}
    </div>
  );
}
