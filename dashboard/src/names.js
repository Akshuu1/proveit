// Readable names for the models that were measured. Anything else is shown as it is.
const known = [[/^ollama qwen3\.5-4b$/, 'Qwen 3.5 4B, run locally'], [/^groq openai\/gpt-oss-120b \(backups.*$/, 'GPT-OSS 120B on Groq, with two backups']];
export const modelName = (name) => known.find(([pattern]) => pattern.test(name))?.[1] ?? name.trim();
