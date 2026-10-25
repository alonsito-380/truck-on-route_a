import { useState } from 'react';
import { MdCheck, MdContentCopy, MdWarningAmber } from 'react-icons/md';
import { Dialog } from '../ConfirmDialog';
import { Button } from '../ui/Button';

/** Shows a new GPS key once (only its hash is stored), with Copiar and the simulator command. */
export function DeviceKeyDialog({ open, truck, deviceKey, onClose }) {
  const [copied, setCopied] = useState(null);
  const command = `npm run simulate -- --truck ${truck?.economicNumber ?? '<número>'} --key ${deviceKey}`;

  async function copy(text, what) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied(null);
    }
  }

  return (
    <Dialog
      open={open}
      title={`Llave del GPS de ${truck?.economicNumber ?? ''}`}
      onClose={onClose}
      footer={<Button onClick={onClose}>Ya la guardé</Button>}
    >
      <p className="flex items-start gap-2 rounded-control bg-warning-container p-3 font-bold text-warning">
        <MdWarningAmber aria-hidden className="mt-0.5 size-5 shrink-0" />
        Guárdala ahora; no se volverá a mostrar.
      </p>
      <div className="flex flex-col gap-1.5">
        <span className="font-bold">Identificador del GPS</span>
        <code className="rounded-control bg-surface-variant p-3">{truck?.device?.deviceUid}</code>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="font-bold">Llave</span>
        <code className="break-all rounded-control bg-surface-variant p-3" data-testid="device-key">
          {deviceKey}
        </code>
        <Button
          variant="secondary"
          icon={copied === 'key' ? MdCheck : MdContentCopy}
          onClick={() => copy(deviceKey, 'key')}
        >
          {copied === 'key' ? 'Copiada' : 'Copiar llave'}
        </Button>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="font-bold">Probar con el simulador (desde la carpeta backend)</span>
        <code className="break-all rounded-control bg-surface-variant p-3 text-sm">{command}</code>
        <Button
          variant="ghost"
          icon={copied === 'command' ? MdCheck : MdContentCopy}
          onClick={() => copy(command, 'command')}
        >
          {copied === 'command' ? 'Copiado' : 'Copiar comando'}
        </Button>
      </div>
    </Dialog>
  );
}
