// Motor compartido de coincidencia de reglas de Instagram (Webhook + Simulador Admin)

export function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseKeywords(raw) {
  if (Array.isArray(raw)) {
    return raw.map(normalizeText).filter(Boolean);
  }
  return String(raw || '')
    .split(',')
    .map(normalizeText)
    .filter(Boolean);
}

export function parsePublicReplies(raw) {
  if (Array.isArray(raw)) {
    return raw.map((r) => String(r || '').trim()).filter(Boolean);
  }
  return String(raw || '')
    .split('\n')
    .map((r) => r.trim())
    .filter(Boolean);
}

/**
 * Encuentra la mejor regla activa que coincide con un comentario o DM entrante.
 * Prioridad:
 * 1. Reglas con mediaId específico + palabra clave
 * 2. Reglas globales + palabra clave
 * 3. Reglas con mediaId específico + cualquier texto (matchAny)
 * 4. Reglas globales + cualquier texto (matchAny)
 */
export function matchInstagramRule(rules, { triggerType, text, mediaId = '', channel = 'instagram' }) {
  const normalizedInput = normalizeText(text);
  if (!normalizedInput) return null;

  const activeRules = (rules || []).filter((rule) => {
    if (!rule || rule.active === false) return false;
    const ruleChannel = rule.channel || 'instagram';
    if (ruleChannel !== 'both' && ruleChannel !== channel) return false;
    const trigger = rule.trigger || 'both';
    if (trigger !== 'both' && trigger !== triggerType) return false;

    const ruleMediaId = String(rule.mediaId || '').trim();
    if (triggerType === 'comment' && ruleMediaId) {
      if (!mediaId || String(mediaId).trim() !== ruleMediaId) return false;
    }
    return true;
  });

  // Ordenar por especificidad (mediaId específico primero, palabras clave antes que matchAny)
  const sorted = [...activeRules].sort((a, b) => {
    const score = (r) => {
      let s = 0;
      if (String(r.mediaId || '').trim()) s += 4;
      if (!r.matchAny) s += 2;
      return s;
    };
    return score(b) - score(a);
  });

  for (const rule of sorted) {
    if (rule.matchAny) {
      return { rule, matchedKeyword: '(cualquier mensaje)' };
    }
    const keywords = parseKeywords(rule.keywords);
    for (const kw of keywords) {
      if (kw && normalizedInput.includes(kw)) {
        return { rule, matchedKeyword: kw };
      }
    }
  }

  return null;
}

export function pickPublicReply(rule) {
  if (!rule || !rule.sendPublicReply) return '';
  const variations = parsePublicReplies(rule.publicReplies);
  if (variations.length === 0) return '';
  const idx = Math.floor(Math.random() * variations.length);
  return variations[idx];
}

export function sanitizeButtons(buttons) {
  if (!Array.isArray(buttons)) return [];
  return buttons
    .map((btn) => ({
      title: String(btn?.title || '').trim().slice(0, 20),
      url: String(btn?.url || '').trim(),
    }))
    .filter((btn) => btn.title && /^https?:\/\/.+/i.test(btn.url))
    .slice(0, 3);
}

/**
 * Construye el objeto `message` oficial para Graph API (graph.instagram.com/v21.0/{ig-id}/messages)
 * Si hay botones válidos con URL, usa Button Template; si no, texto plano.
 */
export function buildInstagramMessagePayload(dmText, buttons = []) {
  const cleanText = String(dmText || '').trim();
  const validButtons = sanitizeButtons(buttons);

  if (validButtons.length > 0) {
    return {
      attachment: {
        type: 'template',
        payload: {
          template_type: 'button',
          text: cleanText.slice(0, 640) || '¡Hola! Aquí tienes la información de Escuela MPS:',
          buttons: validButtons.map((btn) => ({
            type: 'web_url',
            title: btn.title,
            url: btn.url,
          })),
        },
      },
    };
  }

  return {
    text: cleanText.slice(0, 1000) || '¡Hola! Gracias por escribir a Escuela MPS.',
  };
}
