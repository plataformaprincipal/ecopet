"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AccessibleFormDemo() {
  const { t } = useTranslation();
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    age: "",
    newsletter: false,
    contact: "email",
    species: "",
    message: "",
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  const helpId = "demo-form-help";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{t("fnd.accessibleFormDemo.formularioDeExemplo")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate aria-describedby={helpId}>
          <p id={helpId} className="text-sm text-muted-foreground">
            {t("fnd.accessibleFormDemo.todosOsCamposMarcadosCom")}
          </p>

          <div>
            <label htmlFor="demo-name" className="mb-1 block text-sm font-medium">
              Nome completo *
            </label>
            <Input
              id="demo-name"
              type="text"
              placeholder={t("fnd.accessibleFormDemo.digiteSeuNome")}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              aria-describedby="demo-name-hint"
            />
            <p id="demo-name-hint" className="mt-1 text-xs text-muted-foreground">
              {t("fnd.accessibleFormDemo.campoDeTextoSimplesCom")}
            </p>
          </div>

          <div>
            <label htmlFor="demo-email" className="mb-1 block text-sm font-medium">
              {t("fnd.accessibleFormDemo.eMail")}
            </label>
            <Input
              id="demo-email"
              type="email"
              placeholder={t("fnd.accessibleFormDemo.seuEmailCom")}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div>
            <label htmlFor="demo-age" className="mb-1 block text-sm font-medium">
              {t("fnd.accessibleFormDemo.idadeDoPetAnos")}
            </label>
            <Input
              id="demo-age"
              type="number"
              min={0}
              max={30}
              placeholder="Ex.: 3"
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              aria-describedby="demo-age-hint"
            />
            <p id="demo-age-hint" className="mt-1 text-xs text-muted-foreground">
              {t("fnd.accessibleFormDemo.campoNumericoComValorMinimo")}
            </p>
          </div>

          <div>
            <label htmlFor="demo-password" className="mb-1 block text-sm font-medium">
              {t("fnd.accessibleFormDemo.senhaDeExemplo")}
            </label>
            <Input
              id="demo-password"
              type="password"
              placeholder={t("fnd.accessibleFormDemo.minimo8Caracteres")}
              autoComplete="new-password"
              aria-describedby="demo-password-hint"
            />
            <p id="demo-password-hint" className="mt-1 text-xs text-muted-foreground">
              {t("fnd.accessibleFormDemo.campoDeSenhaNaoSera")}
            </p>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.newsletter}
                onChange={(e) => setForm({ ...form, newsletter: e.target.checked })}
                aria-describedby="demo-checkbox-hint"
              />
              Desejo receber novidades por e-mail
            </label>
            <p id="demo-checkbox-hint" className="mt-1 text-xs text-muted-foreground">
              {t("fnd.accessibleFormDemo.exemploDeCheckbox")}
            </p>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">{t("fnd.accessibleFormDemo.preferenciaDeContato")}</legend>
            <div className="flex flex-wrap gap-4" role="radiogroup">
              {[
                { value: "email", label: "E-mail" },
                { value: "phone", label: "Telefone" },
                { value: "whatsapp", label: "WhatsApp" },
              ].map((opt) => (
                <label key={opt.value} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="contact"
                    value={opt.value}
                    checked={form.contact === opt.value}
                    onChange={() => setForm({ ...form, contact: opt.value })}
                    required
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="demo-species" className="mb-1 block text-sm font-medium">
              {t("fnd.accessibleFormDemo.especieDoPet")}
            </label>
            <select
              id="demo-species"
              className="w-full rounded border px-3 py-2 text-sm"
              value={form.species}
              onChange={(e) => setForm({ ...form, species: e.target.value })}
            >
              <option value="">{t("fnd.accessibleFormDemo.selecione")}</option>
              <option value="dog">{t("fnd.accessibleFormDemo.cao")}</option>
              <option value="cat">Gato</option>
              <option value="bird">Ave</option>
              <option value="other">Outro</option>
            </select>
          </div>

          <div>
            <label htmlFor="demo-message" className="mb-1 block text-sm font-medium">
              Mensagem
            </label>
            <textarea
              id="demo-message"
              className="w-full rounded border px-3 py-2 text-sm"
              rows={4}
              placeholder={t("fnd.accessibleFormDemo.escrevaSuaMensagemAqui")}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </div>

          <Button type="submit">{t("fnd.accessibleFormDemo.enviarDemonstracao")}</Button>

          {submitted && (
            <p role="status" className="text-sm text-green-700">
              {t("fnd.accessibleFormDemo.formularioEnviadoComSucessoDemonstracao")}
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
