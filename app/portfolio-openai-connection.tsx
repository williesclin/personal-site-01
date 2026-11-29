'use client';

import {useRef, useState, type FormEvent} from 'react';

export type PortfolioAIAvailability = {status: string; model: string | null; personal?: 'connected' | 'disconnected' | 'unavailable'};

export function PortfolioOpenAIConnection({locale, ai, onChange, disabled = false}: {
 locale: string; ai: PortfolioAIAvailability; onChange: (value: PortfolioAIAvailability) => void; disabled?: boolean;
}) {
 const t = (en: string, zh: string) => locale === 'zh-hant' ? zh : en;
 const [pending, setPending] = useState(false);
 const [message, setMessage] = useState('');
 const disclosure = useRef<HTMLDetailsElement>(null);
 const configured = ai.personal === 'connected';
 const available = configured || ai.personal === 'disconnected';

 async function change(action: 'save' | 'remove', key?: string) {
  if (disabled || pending) return;
  setPending(true); setMessage('');
  try {
   const response = await fetch('/api/portfolio-openai', {method: 'POST', headers: {'Content-Type': 'application/json'},
    cache: 'no-store', body: JSON.stringify({p_action: action, ...(key ? {key} : {})})});
   const result = await response.json();
   if (result.status === 'invalid-key') {setMessage(t('Enter a valid OpenAI API key beginning with sk-.', '請輸入以 sk- 開頭的 OpenAI API 金鑰。')); return;}
   if (!response.ok || result.personal !== (action === 'save' ? 'connected' : 'disconnected')) throw Error();
   onChange(result);
   setMessage(action === 'save' ? t('Key saved. Select a holding and run an analysis.', '金鑰已儲存。選一檔持倉即可開始分析。') : t('Personal key disconnected.', '已解除個人金鑰連結。'));
   if (disclosure.current) disclosure.current.open = false;
  } catch {setMessage(t('Could not update the connection. Try again shortly.', '無法更新連結，請稍後重試。'));}
  finally {setPending(false);}
 }

 function save(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const form = event.currentTarget;
  const key = String(new FormData(form).get('openai-key') ?? '').trim();
  form.reset();
  void change('save', key);
 }

 if (ai.status === 'demo') return null;
 if (!available) return <p className="portfolio-muted portfolio-key-state">{t('Personal API key settings are temporarily unavailable.', '個人 API 金鑰設定暫不可用。')}</p>;
 return <div className="portfolio-key-state">
  <details className="portfolio-csv" ref={disclosure}>
   <summary>{configured ? t('Manage my OpenAI API key', '管理我的 OpenAI API 金鑰') : t('Connect my OpenAI API key', '連結我的 OpenAI API 金鑰')}</summary>
   <p className="portfolio-muted">{t('Your key is encrypted for this account. Analyses use your OpenAI API project’s separate billing.', '金鑰加密儲存在你的帳號下。分析費用由你的 OpenAI API 專案獨立計費。')} <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">{t('Get an API key', '前往 OpenAI 建立金鑰')} ↗</a></p>
   <form className="portfolio-key-form" method="post" onSubmit={save} autoComplete="off">
    <label>{configured ? t('Replacement API key', '更新 API 金鑰') : t('OpenAI API key', 'OpenAI API 金鑰')}
     <input name="openai-key" type="password" autoComplete="off" placeholder="sk-proj-…" minLength={23} maxLength={303} spellCheck={false} required disabled={pending || disabled}/>
    </label>
    <div className="actions"><button className="btn primary" type="submit" disabled={pending || disabled}>{t('Save key', '儲存金鑰')}</button>
     {configured && <button className="btn" type="button" disabled={pending || disabled} onClick={() => void change('remove')}>{t('Disconnect', '解除連結')}</button>}</div>
   </form>
  </details>
  {message && <p className="portfolio-muted" role="status">{message}</p>}
 </div>;
}
