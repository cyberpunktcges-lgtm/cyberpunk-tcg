import React, { useEffect, useState } from 'react';
import { X, Download, Share2, Copy, Check, ExternalLink, Sparkles } from 'lucide-react';

const CYBER_CLIP =
  'polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px))';
const CYBER_BTN =
  'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))';

function stripHtmlToPlain(raw = '', maxChars = 220) {
  const beforeMore = String(raw || '').split(/<!--\s*more\s*-->/i)[0] || String(raw || '');
  const plain = beforeMore
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxChars) return plain;
  return `${plain.slice(0, maxChars).trim()}...`;
}

function wrapCanvasLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:\s]*$/, '') + '...';
          return lines;
        }
      }
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function loadImageClean(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderInstagramPostCanvas(article, format = 'feed') {
  const isStory = format === 'story';
  const W = 1080;
  const H = isStory ? 1920 : 1350;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Fondo base negro Cyberpunk
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, W, H);

  // 2. Imagen destacada de la noticia (cover-crop en la mitad superior / 62%)
  const imgSrc =
    article?.image ||
    article?.featuredCardImg ||
    '/images/wallpapers/Night_City_3840x2160.png';
  let heroImg = await loadImageClean(imgSrc);
  if (!heroImg) {
    heroImg = await loadImageClean('/images/wallpapers/Night_City_3840x2160.png');
  }

  const photoHeight = isStory ? Math.round(H * 0.56) : Math.round(H * 0.56);

  if (heroImg) {
    const imgRatio = heroImg.width / heroImg.height;
    const boxRatio = W / photoHeight;
    let drawW = W;
    let drawH = photoHeight;
    let offsetX = 0;
    let offsetY = 0;

    if (imgRatio > boxRatio) {
      drawH = photoHeight;
      drawW = drawH * imgRatio;
      offsetX = (W - drawW) / 2;
    } else {
      drawW = W;
      drawH = drawW / imgRatio;
      offsetY = (photoHeight - drawH) * 0.25;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, photoHeight + 40);
    ctx.clip();
    ctx.drawImage(heroImg, offsetX, offsetY, drawW, drawH);
    ctx.restore();
  }

  // Degradado cinematográfico superior + transición suave al bloque inferior
  const topGrad = ctx.createLinearGradient(0, 0, 0, 220);
  topGrad.addColorStop(0, 'rgba(7, 10, 16, 0.85)');
  topGrad.addColorStop(1, 'rgba(7, 10, 16, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 220);

  const midGrad = ctx.createLinearGradient(0, photoHeight - 280, 0, photoHeight + 50);
  midGrad.addColorStop(0, 'rgba(7, 10, 16, 0)');
  midGrad.addColorStop(0.65, 'rgba(7, 10, 16, 0.88)');
  midGrad.addColorStop(1, '#070a10');
  ctx.fillStyle = midGrad;
  ctx.fillRect(0, photoHeight - 280, W, 330);

  // Scanlines sutiles sobre el fondo inferior
  ctx.fillStyle = 'rgba(0, 240, 255, 0.025)';
  for (let y = photoHeight; y < H; y += 8) {
    ctx.fillRect(0, y, W, 2);
  }

  // Marco neón exterior
  ctx.strokeStyle = '#FCEE0A';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, W - 52, H - 52);

  // Esquina superior derecha cian + inferior izquierda roja
  ctx.fillStyle = '#00F0FF';
  ctx.fillRect(W - 180, 23, 157, 10);
  ctx.fillStyle = '#FF003C';
  ctx.fillRect(23, H - 33, 220, 10);

  // 3. Cabecera de marca arriba
  const topPadY = isStory ? 115 : 68;
  ctx.fillStyle = '#FCEE0A';
  ctx.fillRect(62, topPadY, 470, 52);
  ctx.fillStyle = '#070a10';
  ctx.font = '900 24px monospace';
  ctx.fillText('CYBERPUNK TCG ESPAÑA // NOTICIA', 82, topPadY + 34);

  const badgeText = String(article?.category || article?.tag || article?.faction || 'NIGHT CITY').toUpperCase();
  ctx.font = '900 22px monospace';
  const badgeW = Math.min(360, Math.max(150, ctx.measureText(badgeText).width + 44));
  ctx.fillStyle = '#FF003C';
  ctx.fillRect(W - 62 - badgeW, topPadY, badgeW, 52);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(badgeText, W - 62 - badgeW + 22, topPadY + 34);

  // 4. Bloque de titular y resumen
  const contentX = 68;
  const contentW = W - 136;
  let cursorY = isStory ? photoHeight + 28 : photoHeight - 18;

  // Línea separadora láser cian
  ctx.fillStyle = '#00F0FF';
  ctx.fillRect(contentX, cursorY, 130, 6);
  if (article?.date) {
    ctx.fillStyle = '#00F0FF';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(String(article.date).toUpperCase(), contentX + 154, cursorY + 10);
  }

  cursorY += isStory ? 76 : 64;

  // Titular grande
  const titleText = String(article?.title || 'Cyberpunk TCG España').toUpperCase();
  const titleFontSize = titleText.length > 62 ? 46 : titleText.length > 42 ? 54 : 60;
  ctx.font = `900 ${titleFontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  const titleLines = wrapCanvasLines(ctx, titleText, contentW, isStory ? 4 : 3);
  const titleLineH = Math.round(titleFontSize * 1.18);
  for (const line of titleLines) {
    ctx.fillText(line, contentX, cursorY);
    cursorY += titleLineH;
  }

  // Resumen limpio
  const excerptPlain = stripHtmlToPlain(article?.excerpt || article?.content || '', isStory ? 260 : 190);
  if (excerptPlain) {
    cursorY += isStory ? 26 : 16;
    ctx.font = '500 31px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = '#CBD5E1';
    const bodyLines = wrapCanvasLines(ctx, excerptPlain, contentW, isStory ? 6 : 4);
    for (const line of bodyLines) {
      ctx.fillText(line, contentX, cursorY);
      cursorY += 44;
    }
  }

  // 5. Pie de tarjeta CTA
  const footerH = isStory ? 175 : 140;
  const footerY = H - 26 - footerH;
  ctx.fillStyle = '#0c1220';
  ctx.fillRect(29, footerY, W - 58, footerH - 3);
  ctx.fillStyle = '#FCEE0A';
  ctx.fillRect(29, footerY, W - 58, 4);

  ctx.fillStyle = '#FCEE0A';
  ctx.font = '900 28px monospace';
  ctx.fillText('LEE LA NOTICIA COMPLETA EN LA WEB', contentX, footerY + 56);

  ctx.fillStyle = '#00F0FF';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('🌐 cyberpunktcg.es/noticias', contentX, footerY + 102);

  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 22px monospace';
  const tagRight = '#CyberpunkTCG';
  const tagW = ctx.measureText(tagRight).width;
  ctx.fillText(tagRight, W - 68 - tagW, footerY + 102);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return { dataUrl, blob };
}

export default function InstagramArticleShareModal({
  article,
  shareUrl,
  onClose,
  onCopyText
}) {
  const [format, setFormat] = useState('feed'); // 'feed' (4:5) | 'story' (9:16)
  const [previewUrl, setPreviewUrl] = useState('');
  const [imageBlob, setImageBlob] = useState(null);
  const [generating, setGenerating] = useState(true);
  const [captionCopied, setCaptionCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const cleanExcerpt = stripHtmlToPlain(article?.excerpt || article?.content || '', 210);
  const defaultCaption = `📰 ${article?.title || 'Cyberpunk TCG España'}\n\n${
    cleanExcerpt ? `${cleanExcerpt}\n\n` : ''
  }🔗 Lee la noticia completa en:\n${shareUrl}\n\n#CyberpunkTCG #CyberpunkTCGEspaña #NightCity #TCG`;

  const [caption, setCaption] = useState(defaultCaption);

  useEffect(() => {
    setCaption(defaultCaption);
  }, [article?.id, shareUrl]);

  useEffect(() => {
    let cancelled = false;
    setGenerating(true);
    setStatusMsg('');
    renderInstagramPostCanvas(article, format)
      .then(({ dataUrl, blob }) => {
        if (cancelled) return;
        setPreviewUrl(dataUrl);
        setImageBlob(blob);
      })
      .catch((err) => {
        console.error('Error generando imagen para Instagram:', err);
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [article, format]);

  if (!article) return null;

  const slug = String(article.title || 'noticia')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
  const fileName = `cyberpunk-tcg-${slug || 'noticia'}-${format === 'story' ? 'story-9x16' : 'post-4x5'}.png`;

  const canShareImageNatively = (() => {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || !imageBlob) {
        return false;
      }
      const testFile = new File([imageBlob], fileName, { type: 'image/png' });
      return typeof navigator.canShare === 'function' && navigator.canShare({ files: [testFile] });
    } catch {
      return false;
    }
  })();

  const copyCaptionNow = async () => {
    if (onCopyText) {
      await onCopyText(caption);
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(caption);
    }
    setCaptionCopied(true);
    setTimeout(() => setCaptionCopied(false), 2500);
  };

  const handleNativeShareToInstagram = async () => {
    if (!imageBlob) return;
    await copyCaptionNow();
    try {
      const file = new File([imageBlob], fileName, { type: 'image/png' });
      await navigator.share({
        files: [file],
        title: article.title || 'Cyberpunk TCG España',
        text: caption
      });
      setStatusMsg('✓ ¡Post enviado! Si Instagram no pegó el texto automáticamente, ya lo tienes copiado.');
    } catch (err) {
      if (err?.name !== 'AbortError') {
        handleDownloadAndCopy();
      }
    }
  };

  const handleDownloadAndCopy = async () => {
    if (!imageBlob) return;
    await copyCaptionNow();
    const url = URL.createObjectURL(imageBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg('✓ Imagen PNG descargada y texto copiado. Súbela en Instagram («+ Crear») y pega el texto.');
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ clipPath: CYBER_CLIP }}
        className="w-full max-w-4xl bg-[#070a10] border-2 border-[#E1306C] shadow-[0_0_55px_rgba(225,48,108,0.35)] overflow-hidden my-auto"
      >
        {/* Cabecera */}
        <div className="px-5 py-3.5 bg-[#04070d] border-b border-[#E1306C]/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2 py-0.5 bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] text-white font-mono font-black text-[10px] uppercase tracking-wider shrink-0">
              INSTAGRAM STUDIO
            </span>
            <h3 className="text-sm sm:text-base font-black text-white uppercase truncate">
              CREAR POST DE NOTICIA CON IMAGEN
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-white cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo: Izquierda Vista Previa PNG | Derecha Controles y Caption */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Vista previa de la imagen generada */}
          <div className="md:col-span-5 flex flex-col items-center gap-3">
            <div className="flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={() => setFormat('feed')}
                style={{ clipPath: CYBER_BTN }}
                className={`flex-1 py-2 px-3 font-mono text-[11px] font-black uppercase cursor-pointer border transition-all ${
                  format === 'feed'
                    ? 'bg-[#FCEE0A] border-[#FCEE0A] text-[#070a10]'
                    : 'bg-black border-gray-800 text-gray-400 hover:text-white'
                }`}
              >
                📱 Post Feed (4:5)
              </button>
              <button
                type="button"
                onClick={() => setFormat('story')}
                style={{ clipPath: CYBER_BTN }}
                className={`flex-1 py-2 px-3 font-mono text-[11px] font-black uppercase cursor-pointer border transition-all ${
                  format === 'story'
                    ? 'bg-[#00F0FF] border-[#00F0FF] text-[#070a10]'
                    : 'bg-black border-gray-800 text-gray-400 hover:text-white'
                }`}
              >
                ⚡ Story (9:16)
              </button>
            </div>

            <div className="w-full max-w-[300px] bg-black border border-gray-800 rounded overflow-hidden shadow-2xl flex items-center justify-center min-h-[340px]">
              {generating || !previewUrl ? (
                <div className="text-center p-6 space-y-2">
                  <Sparkles className="w-7 h-7 text-[#FCEE0A] mx-auto animate-spin" />
                  <span className="text-xs font-mono text-gray-400 block">
                    Generando imagen HD ({format === 'story' ? '1080×1920' : '1080×1350'})...
                  </span>
                </div>
              ) : (
                <img
                  src={previewUrl}
                  alt="Vista previa del post para Instagram"
                  className="w-full h-auto block max-h-[420px] object-contain"
                />
              )}
            </div>
          </div>

          {/* Derecha: Texto + Botones de Compartir / Descargar */}
          <div className="md:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-mono font-black uppercase text-[#00F0FF] tracking-wider">
                  TEXTO DEL POST (CAPTION + HASHTAGS):
                </label>
                <button
                  type="button"
                  onClick={copyCaptionNow}
                  className="px-2.5 py-1 bg-black border border-[#00F0FF]/50 hover:bg-[#00F0FF] text-[#00F0FF] hover:text-black font-mono text-[10px] font-black uppercase flex items-center gap-1 cursor-pointer transition-colors"
                >
                  {captionCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{captionCopied ? 'COPIADO' : 'COPIAR TEXTO'}</span>
                </button>
              </div>
              <textarea
                rows={6}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full bg-[#04070d] border border-gray-800 focus:border-[#E1306C] p-3 text-xs text-gray-100 font-sans leading-relaxed outline-none resize-none"
              />
            </div>

            {/* Botones principales */}
            <div className="space-y-2.5">
              {canShareImageNatively && (
                <button
                  type="button"
                  disabled={generating || !imageBlob}
                  onClick={handleNativeShareToInstagram}
                  style={{ clipPath: CYBER_BTN }}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] hover:brightness-110 text-white font-mono font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_24px_rgba(225,48,108,0.45)] disabled:opacity-40 transition-all"
                >
                  <Share2 className="w-4 h-4" />
                  <span>COMPARTIR IMAGEN EN INSTAGRAM (FEED / STORIES)</span>
                </button>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={generating || !imageBlob}
                  onClick={handleDownloadAndCopy}
                  style={{ clipPath: CYBER_BTN }}
                  className="py-3 px-4 bg-[#FCEE0A] hover:bg-white text-[#070a10] font-mono font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_18px_rgba(252,238,10,0.35)] disabled:opacity-40 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>DESCARGAR PNG + COPIAR TEXTO</span>
                </button>

                <a
                  href="https://www.instagram.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={copyCaptionNow}
                  style={{ clipPath: CYBER_BTN }}
                  className="py-3 px-4 bg-[#E1306C]/20 hover:bg-[#E1306C] border border-[#E1306C] text-[#E1306C] hover:text-white font-mono font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>ABRIR INSTAGRAM</span>
                </a>
              </div>
            </div>

            {statusMsg && (
              <div className="p-2.5 bg-[#00FF9C]/10 border border-[#00FF9C]/60 text-[#00FF9C] text-xs font-mono">
                {statusMsg}
              </div>
            )}

            <p className="text-[11px] text-gray-400 font-sans leading-relaxed bg-black/60 border border-gray-800 p-3">
              {canShareImageNatively ? (
                <>
                  <strong className="text-white">En móvil:</strong> pulsa el botón rosa superior y elige{' '}
                  <strong className="text-[#FCEE0A]">Instagram (Publicación o Historias)</strong>. La imagen se carga sola y el texto ya queda copiado para pegarlo en el pie de foto.
                </>
              ) : (
                <>
                  <strong className="text-white">Cómo publicarlo en 2 pasos (PC):</strong> Instagram no permite a ninguna web rellenar un post automáticamente en escritorio. Pulsa{' '}
                  <strong className="text-[#FCEE0A]">Descargar PNG + Copiar texto</strong>, abre Instagram, pulsa{' '}
                  <strong className="text-white">«+ Crear»</strong>, arrastra la imagen descargada y pega el texto (<code className="text-[#00F0FF]">Ctrl+V</code>). Desde el móvil sí te aparecerá el botón directo a Feed/Stories.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
