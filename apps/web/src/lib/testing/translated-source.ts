import pt from "@/i18n/locales/pt-BR.json";

/** Troca t("chave") pelo texto em português, para testes que conferem o que a tela mostra. */
export function withTranslations(src: string): string {
  return src.replace(/\bt\(\s*"([\w.-]+)"/g, (all, key: string) => {
    const value = key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), pt);
    return typeof value === "string" ? `t("${value}"` : all;
  });
}
