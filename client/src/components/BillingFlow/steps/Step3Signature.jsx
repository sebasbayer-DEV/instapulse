import { useState, useRef } from "react";
import { Upload, X, RotateCcw } from "lucide-react";
import { tx } from "../../../lib/i18n.js";

export default function Step3Signature({ data, setData }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [uploadMode, setUploadMode] = useState(!data.signature);

  const startDrawing = (e) => {
    if (!canvasRef.current) return;
    setIsDrawing(true);
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ctx = canvas.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e) => {
    if (!isDrawing || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ctx = canvas.getContext("2d");
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const saveSignature = () => {
    if (canvasRef.current) {
      const dataUrl = canvasRef.current.toDataURL("image/png");
      setData({ ...data, signature: dataUrl });
      setUploadMode(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        if (canvasRef.current) {
          const canvas = canvasRef.current;
          const ctx = canvas.getContext("2d");
          const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
          const x = (canvas.width - img.width * scale) / 2;
          const y = (canvas.height - img.height * scale) / 2;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
          const dataUrl = canvas.toDataURL("image/png");
          setData({ ...data, signature: dataUrl });
          setUploadMode(false);
        }
      };
      img.src = event.target?.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {tx("Carga una imagen de tu firma o dibuja una aquí. Se incluirá en todas tus cuentas de cobro.", "Upload an image of your signature or draw one here. It will be included on all your invoices.")}
      </p>

      <div className="rounded-lg border-2 border-slate-200 bg-slate-50 p-6">
        {data.signature && !uploadMode ? (
          <div className="space-y-4">
            <div className="flex items-center justify-center bg-white border border-slate-200 rounded-lg p-4">
              <img src={data.signature} alt={tx("Firma", "Signature")} className="max-h-32 object-contain" />
            </div>
            <button
              type="button"
              onClick={() => setUploadMode(true)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              {tx("Cambiar firma", "Change signature")}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  clearCanvas();
                  setUploadMode(false);
                }}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  !uploadMode ? "bg-accent text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {tx("Dibujar", "Draw")}
              </button>
              <button
                type="button"
                onClick={() => setUploadMode(true)}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  uploadMode ? "bg-accent text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {tx("Subir imagen", "Upload image")}
              </button>
            </div>

            {!uploadMode ? (
              <div className="space-y-3">
                <canvas
                  ref={canvasRef}
                  width={400}
                  height={150}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  className="w-full border border-slate-300 rounded-lg cursor-crosshair bg-white"
                  style={{ touchAction: "none" }}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <RotateCcw size={13} /> {tx("Limpiar", "Clear")}
                  </button>
                  <button
                    type="button"
                    onClick={saveSignature}
                    className="flex-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark"
                  >
                    {tx("Guardar firma", "Save signature")}
                  </button>
                </div>
              </div>
            ) : (
              <label className="block cursor-pointer rounded-lg border-2 border-dashed border-slate-300 bg-white p-6 text-center hover:border-accent hover:bg-accent/5 transition">
                <Upload size={24} className="mx-auto mb-2 text-slate-400" />
                <p className="text-sm font-semibold text-slate-900">{tx("Subir imagen de firma", "Upload signature image")}</p>
                <p className="text-xs text-slate-500 mt-1">{tx("JPG, PNG o GIF", "JPG, PNG or GIF")}</p>
                <input
                  type="file"
                  onChange={handleFileUpload}
                  className="hidden"
                  accept=".jpg,.jpeg,.png,.gif"
                />
              </label>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
