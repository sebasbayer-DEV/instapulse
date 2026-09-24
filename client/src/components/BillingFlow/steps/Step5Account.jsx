import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { tx } from "../../../lib/i18n.js";

export default function Step5Account({ data, setData }) {
  const [showPassword, setShowPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  const updatePassword = (pwd) => {
    setData({ ...data, accountPassword: pwd });
    // Calcular fuerza: longitud + variedad de caracteres
    let strength = 0;
    if (pwd.length >= 8) strength++;
    if (pwd.length >= 12) strength++;
    if (/[A-Z]/.test(pwd)) strength++;
    if (/[0-9]/.test(pwd)) strength++;
    if (/[!@#$%^&*]/.test(pwd)) strength++;
    setPasswordStrength(strength);
  };

  const strengthLabel = tx(
    ["Muy débil", "Débil", "Regular", "Fuerte", "Muy fuerte", "Excelente"],
    ["Very weak", "Weak", "Fair", "Strong", "Very strong", "Excellent"]
  );
  const strengthColor = ["bg-quemada", "bg-orange-500", "bg-yellow-500", "bg-sana", "bg-sana", "bg-sana"];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold text-slate-900 mb-2">{tx("Crear tu cuenta Creator Pulse", "Create your Creator Pulse account")}</h3>
        <p className="text-sm text-slate-600">
          {tx("Con esta cuenta podrás gestionar tus cuentas de cobro, ver historial de envíos y controlar acceso.", "With this account you can manage your invoices, view your sending history and control access.")}
        </p>
      </div>

      {/* Email */}
      <div>
        <label className="block text-sm font-semibold text-slate-900 mb-2">{tx("Correo electrónico", "Email")}</label>
        <div className="relative">
          <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="email"
            value={data.accountEmail}
            onChange={(e) => setData({ ...data, accountEmail: e.target.value })}
            placeholder={tx("tu@correo.com", "you@email.com")}
            className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1">{tx("Usarás este correo para iniciar sesión", "You will use this email to sign in")}</p>
      </div>

      {/* Contraseña */}
      <div>
        <label className="block text-sm font-semibold text-slate-900 mb-2">{tx("Contraseña", "Password")}</label>
        <div className="relative">
          <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type={showPassword ? "text" : "password"}
            value={data.accountPassword}
            onChange={(e) => updatePassword(e.target.value)}
            placeholder={tx("Mínimo 6 caracteres", "At least 6 characters")}
            className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-10 py-2 text-sm text-slate-900 placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        {/* Password strength indicator */}
        {data.accountPassword && (
          <div className="mt-2 space-y-1">
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className={`h-1 flex-1 rounded-full ${
                    i < passwordStrength ? strengthColor[passwordStrength - 1] : "bg-slate-200"
                  }`}
                />
              ))}
            </div>
            <p className="text-xs font-semibold text-slate-600">
              {tx("Fuerza:", "Strength:")} <span className={strengthColor[passwordStrength - 1]}>{strengthLabel[passwordStrength - 1]}</span>
            </p>
          </div>
        )}

        <p className="text-xs text-slate-500 mt-2">
          {tx("Usa letras mayúsculas, minúsculas, números y símbolos para una contraseña más fuerte.", "Use uppercase and lowercase letters, numbers and symbols for a stronger password.")}
        </p>
      </div>

      {/* Términos */}
      <div className="border-t border-slate-200 pt-4">
        <p className="text-xs text-slate-600">
          {tx("Al crear esta cuenta, aceptas nuestros", "By creating this account, you accept our")}{" "}
          <a href="#" className="text-accent hover:underline">
            {tx("términos de servicio", "terms of service")}
          </a>{" "}
          {tx("y", "and")}{" "}
          <a href="#" className="text-accent hover:underline">
            {tx("política de privacidad", "privacy policy")}
          </a>
          .
        </p>
      </div>

      {/* Alternativas de login */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-600 text-center">{tx("O continúa con", "Or continue with")}</p>
        <button className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <span>🔵</span> Google
        </button>
      </div>
    </div>
  );
}
