import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck } from 'lucide-react';

const COOKIE_ACK_KEY = 'cp_tcg_cookies_ack_v1';

/**
 * Aviso ligero de cookies técnicas y almacenamiento local (LSSI-CE / RGPD).
 * Este sitio únicamente utiliza almacenamiento estrictamente necesario (sesión Firebase Auth,
 * preferencias de interfaz y caché local de partidas). No instala cookies publicitarias ni de rastreo.
 */
export default function CyberCookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const ack = localStorage.getItem(COOKIE_ACK_KEY);
      if (!ack) setVisible(true);
    } catch {
      setVisible(false);
    }
  }, []);

  const handleAccept = () => {
    try {
      localStorage.setItem(COOKIE_ACK_KEY, String(Date.now()));
    } catch {}
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:bottom-4 sm:max-w-md z-[88] font-mono select-none">
      <div className="bg-[#060a13]/96 border border-[#0dfceb]/60 rounded-lg p-3.5 shadow-[0_0_32px_rgba(0,0,0,0.85)] backdrop-blur-md space-y-2.5 text-xs">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded bg-[#0dfceb]/15 border border-[#0dfceb]/50 flex items-center justify-center text-[#0dfceb] shrink-0 mt-0.5">
            <Cookie className="w-4 h-4" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-black uppercase tracking-wider text-white flex items-center gap-1.5">
              <span>COOKIES TÉCNICAS Y PRIVACIDAD</span>
              <ShieldCheck className="w-3.5 h-3.5 text-[#00FF9C]" />
            </div>
            <p className="text-[11px] text-gray-300 font-sans leading-relaxed">
              Usamos únicamente almacenamiento técnico esencial (inicio de sesión con Firebase, tus mazos y preferencias).{' '}
              <strong className="text-white">No utilizamos cookies publicitarias ni de rastreo de terceros.</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
          <div className="flex items-center gap-3 text-[10px]">
            <a href="/cookies" className="text-[#0dfceb] hover:underline font-bold uppercase">
              Política de Cookies
            </a>
            <a href="/privacidad" className="text-gray-400 hover:text-white hover:underline font-bold uppercase">
              Privacidad
            </a>
          </div>
          <button
            type="button"
            onClick={handleAccept}
            className="px-3.5 py-1.5 rounded bg-[#FCEE0A] hover:bg-white text-[#070a10] font-black text-[11px] uppercase tracking-wider cursor-pointer transition-colors"
          >
            ENTENDIDO
          </button>
        </div>
      </div>
    </div>
  );
}
