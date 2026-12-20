/** gpt-transcribe trocou `language` por `languages`; os modelos antigos só aceitam o primeiro. */
export function transcribeLanguage(model: string, code: string): { language: string } | { languages: string[] } {
  return model.startsWith("gpt-transcribe") ? { languages: [code] } : { language: code };
}
