import { useEffect } from 'react';
import { Lock, X } from 'lucide-react';

interface Props {
  /** Cuenta recién creada que aún no ha pagado (si no, es una suscripción que terminó). */
  pendiente: boolean;
  /** Terminó la prueba gratuita sin suscribirse. */
  pruebaTerminada?: boolean;
  esAdmin: boolean;
  onSuscribirme: () => void;
  onClose: () => void;
}

/**
 * Ventana que sale cuando alguien intenta guardar algo sin suscripción activa. Sustituye al aviso
 * pequeño de arriba: tiene que quedar claro que no es un fallo, sino que falta suscribirse.
 */
export default function SinSuscripcionModal({ pendiente, pruebaTerminada = false, esAdmin, onSuscribirme, onClose }: Props) {
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [onClose]);

  return (
    <div className="print:hidden fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-overlay-fade" onClick={onClose} />
      <div role="alertdialog" aria-modal="true" aria-labelledby="sin-suscripcion-titulo" data-testid="sin-suscripcion"
        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md animate-modal-pop p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center"><Lock className="w-6 h-6" /></div>
          <button onClick={onClose} aria-label="Cerrar" className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <h2 id="sin-suscripcion-titulo" className="text-lg font-black text-slate-800">
          {pruebaTerminada ? 'Tu prueba gratuita ha terminado' : pendiente ? 'Suscríbete para empezar a usar Doonty Motor' : 'Tu suscripción no está activa'}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          {pruebaTerminada
            ? 'Para seguir guardando cambios, suscríbete. Tus datos siguen ahí: mientras tanto puedes consultarlos y exportarlos.'
            : pendiente
            ? 'Tu cuenta ya está creada, pero no puedes guardar nada hasta que pagues la suscripción. En cuanto la pagues, podrás usar la aplicación al momento.'
            : 'No se pueden guardar cambios hasta que renueves la suscripción. Mientras tanto puedes consultar y exportar tus datos.'}
        </p>
        {esAdmin ? (
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-1">
            <button onClick={onClose} className="u-btn">Ahora no</button>
            <button onClick={onSuscribirme} className="u-btn pri" autoFocus>{pendiente || pruebaTerminada ? 'Suscribirme' : 'Renovar suscripción'}</button>
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-600">Pídele al administrador de tu taller que active la suscripción.</p>
            <div className="flex justify-end pt-1"><button onClick={onClose} className="u-btn pri" autoFocus>Entendido</button></div>
          </>
        )}
      </div>
    </div>
  );
}
