import { Router } from "express";
import { AppSettingService } from "../services/appSettingService";
import { ConversationService } from "../services/conversationService";
import { LeadService } from "../services/leadService";
import { requireAdminAuth } from "../utils/adminAuth";

export const adminRouter = Router();
const leadService = new LeadService();
const conversationService = new ConversationService();
const appSettingService = new AppSettingService();

function maskPhone(phone: string): string {
  return phone.replace(/\d(?=\d{4})/g, "*");
}

function qualificationMissing(
  contact: { name: string | null; company: string | null },
  lead?: {
    desiredService: string;
    budget: string;
    urgency: string;
  }
): string[] {
  const missing: string[] = [];

  if (!contact.name) missing.push("nome");
  if (!contact.company) missing.push("empresa");
  if (!lead || lead.desiredService === "Nao informado") missing.push("servico");
  if (!lead || lead.urgency === "Nao informado") missing.push("urgencia");
  if (!lead || lead.budget === "Nao informado") missing.push("orcamento");

  return missing;
}

function pageShell(body: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Aurora - Painel de Atendimento</title>
  <style>
    :root { color-scheme: light; font-family: Arial, sans-serif; background: #f6f7f9; color: #172026; }
    body { margin: 0; background: #f6f7f9; }
    header { padding: 18px 24px; background: #111827; color: white; display: flex; justify-content: space-between; gap: 16px; align-items: center; }
    header h1 { font-size: 18px; margin: 0; }
    main { padding: 20px; display: grid; grid-template-columns: 420px 1fr; gap: 20px; align-items: start; }
    .leftCol { display: flex; flex-direction: column; gap: 20px; }
    .rightCol { display: flex; flex-direction: column; gap: 20px; }
    input, button { font: inherit; }
    .token { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
    .token input { width: 240px; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; }
    button { padding: 9px 12px; border: 0; border-radius: 6px; background: #2563eb; color: white; cursor: pointer; }
    button.secondary { background: #475569; }
    button.off { background: #b91c1c; }
    .panel { background: white; border: 1px solid #e5e7eb; border-radius: 8px; min-height: 240px; overflow: hidden; }
    .panel h2 { font-size: 15px; margin: 0; padding: 14px 16px; border-bottom: 1px solid #e5e7eb; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .list { max-height: calc(100vh - 136px); overflow: auto; }
    .item { padding: 12px 14px; border-bottom: 1px solid #edf0f3; cursor: pointer; }
    .item:hover { background: #f8fafc; }
    .item strong { display: block; font-size: 14px; }
    .meta { color: #64748b; font-size: 12px; margin-top: 4px; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; background: #e0f2fe; color: #075985; font-size: 11px; margin-right: 4px; margin-top: 4px; }
    .badge.hot { background: #fee2e2; color: #991b1b; }
    .badge.warn { background: #fef3c7; color: #92400e; }
    .messages { padding: 14px; max-height: calc(100vh - 206px); overflow: auto; }
    .msg { padding: 10px 12px; border-radius: 8px; margin: 8px 0; max-width: 760px; white-space: pre-wrap; line-height: 1.35; }
    .USER { background: #eef2ff; margin-right: auto; }
    .ASSISTANT { background: #f1f5f9; margin-left: auto; }
    .lead { padding: 14px; border-bottom: 1px solid #e5e7eb; background: #fbfdff; font-size: 13px; }
    .lead div { margin: 5px 0; }
    .queue { max-height: 280px; overflow: auto; }
    .queue-item { padding: 12px 14px; border-bottom: 1px solid #edf0f3; }
    .queue-item:last-child, .item:last-child { border-bottom: 0; }
    .queue-item strong { display: block; font-size: 14px; }
    .queue-item .meta { margin-top: 3px; }
    .notice { margin: 20px; padding: 12px 14px; background: #fff7ed; border: 1px solid #fdba74; border-radius: 8px; color: #9a3412; }
    @media (max-width: 900px) { main { grid-template-columns: 1fr; } .list { max-height: 360px; } }
  </style>
</head>
<body>
  <header>
    <h1>Aurora - Painel de Atendimento</h1>
    <div class="token">
      <input id="token" placeholder="ADMIN_API_TOKEN" />
      <button onclick="saveToken()">Salvar token</button>
      <button class="secondary" onclick="clearToken()">Limpar</button>
      <button class="secondary" onclick="loadConversations()">Atualizar</button>
    </div>
  </header>
  ${body}
  <script>
    const tokenInput = document.getElementById('token');
    const queryToken = new URLSearchParams(location.search).get('token');
    if (queryToken) {
      localStorage.setItem('adminToken', queryToken);
      history.replaceState({}, '', location.pathname);
    }
    tokenInput.value = localStorage.getItem('adminToken') || '';
    tokenInput.addEventListener('input', () => {
      localStorage.setItem('adminToken', tokenInput.value.trim());
    });
    function saveToken() {
      localStorage.setItem('adminToken', tokenInput.value.trim());
      loadConversations();
    }
    function clearToken() {
      tokenInput.value = '';
      localStorage.removeItem('adminToken');
      loadConversations();
    }
    function headers() {
      const token = tokenInput.value.trim();
      if (token) localStorage.setItem('adminToken', token);
      return token ? { Authorization: 'Bearer ' + token } : {};
    }
    async function api(path, options = {}) {
      const res = await fetch(path, {
        ...options,
        headers: { ...(options.headers || {}), ...headers(), 'Content-Type': 'application/json' }
      });
      if (!res.ok) {
        const err = new Error('HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      return res.json();
    }
    function esc(value) {
      return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }
    async function setAuroraEnabled(enabled) {
      await api('/admin/settings/aurora', {
        method: 'POST',
        body: JSON.stringify({ enabled })
      });
      loadStatus();
      loadConversations();
    }
    async function loadStatus() {
      const root = document.getElementById('auroraStatus');
      if (!root) return;
      try {
        const data = await api('/admin/settings/aurora');
        root.innerHTML = '<button class="' + (data.enabled ? '' : 'off') + '" onclick="setAuroraEnabled(' + (!data.enabled) + ')">' + (data.enabled ? 'Aurora ligada' : 'Aurora desligada') + '</button>';
      } catch (error) {
        root.innerHTML = '<span class="badge warn">status indisponível</span>';
      }
    }
    async function loadHotLeads() {
      const root = document.getElementById('hotLeads');
      const status = document.getElementById('hotLeadsStatus');
      if (!root || !status) return;
      root.innerHTML = '<div class="queue-item">Carregando...</div>';
      try {
        const data = await api('/admin/leads/hot');
        status.innerHTML = '<span class="badge hot">' + data.leads.length + ' na fila</span>';
        root.innerHTML = data.leads.map(lead => {
          return '<div class="queue-item">' +
            '<strong>' + esc(lead.contact.name || lead.name || 'Sem nome') + '</strong>' +
            '<div class="meta">' + esc(lead.contact.phone) + ' | ' + esc(lead.status) + ' | score ' + esc(lead.score) + '</div>' +
            '<div class="meta">' + esc(lead.desiredService || 'Nao informado') + ' | ' + esc(lead.budget || 'Nao informado') + ' | ' + esc(lead.urgency || 'Nao informado') + '</div>' +
            '<div class="meta">' + esc(lead.company || lead.contact.company || 'Sem empresa') + '</div>' +
            '<div class="meta">' + esc(lead.notes || '') + '</div>' +
          '</div>';
        }).join('') || '<div class="queue-item">Nenhum lead quente no momento.</div>';
      } catch (error) {
        status.innerHTML = '<span class="badge warn">indisponivel</span>';
        root.innerHTML = '<div class="queue-item">Erro: ' + esc(error.message) + '</div>';
      }
    }
    async function loadConversations() {
      const root = document.getElementById('conversations');
      root.innerHTML = '<div class="item">Carregando...</div>';
      try {
        const data = await api('/admin/conversations');
        root.innerHTML = data.conversations.map(c => {
          const hot = c.status === 'HUMAN_HANDOFF' || /fechar|contratar|contrato|pagamento|pix|wilian/i.test(c.latestUserMessage || '');
          return '<div class="item" onclick="loadDetails(\\'' + c.id + '\\')">' +
            '<strong>' + esc(c.contact.name || 'Sem nome') + '</strong>' +
            '<div class="meta">' + esc(c.contact.phone) + ' | ' + esc(c.status) + '</div>' +
            '<div class="meta">' + (hot ? '<span class="badge hot">lead quente</span>' : '') +
            (c.missing || []).map(m => '<span class="badge warn">' + esc(m) + '</span>').join('') + '</div>' +
            (c.summary ? '<div class="meta">' + esc(c.summary) + '</div>' : '') +
            '<div class="meta">' + esc(c.latestUserMessage || '') + '</div>' +
          '</div>';
        }).join('') || '<div class="item">Nenhuma conversa.</div>';
      } catch (error) {
        if (error.status === 401) {
          root.innerHTML = '<div class="item">401: informe o ADMIN_API_TOKEN e clique em Salvar token. Se quiser, abra o painel com <code>?token=SEU_TOKEN</code>.</div>';
          return;
        }
        root.innerHTML = '<div class="item">Erro: ' + esc(error.message) + '</div>';
      }
      loadStatus();
      loadHotLeads();
    }
    async function loadDetails(id) {
      const root = document.getElementById('details');
      root.innerHTML = '<div class="messages">Carregando...</div>';
      try {
        const { conversation } = await api('/admin/conversations/' + id);
        const lead = conversation.lead;
        root.innerHTML =
          '<div class="lead">' +
          '<div><strong>Contato:</strong> ' + esc(conversation.contact.name || 'Sem nome') + ' - ' + esc(conversation.contact.phone) + '</div>' +
          '<div><strong>Status:</strong> ' + esc(conversation.status) + '</div>' +
          '<div><strong>Resumo:</strong> ' + esc(conversation.summary || 'Sem resumo ainda') + '</div>' +
          '<div><strong>Lead:</strong> ' + esc(lead?.desiredService || 'Nao informado') + ' | ' + esc(lead?.budget || 'Nao informado') + ' | ' + esc(lead?.urgency || 'Nao informado') + '</div>' +
          '<div><strong>Faltando:</strong> ' + (conversation.missing || []).map(esc).join(', ') + '</div>' +
          '</div>' +
          '<div class="messages">' + conversation.messages.map(m =>\n            '<div class="msg ' + esc(m.role) + '"><strong>' + esc(m.role) + '</strong><br>' + esc(m.content) + '</div>'\n          ).join('') + '</div>';
      } catch (error) {
        if (error.status === 401) {
          root.innerHTML = '<div class="messages">401: informe o ADMIN_API_TOKEN e clique em Salvar token. Se quiser, abra o painel com <code>?token=SEU_TOKEN</code>.</div>';
          return;
        }
        root.innerHTML = '<div class="messages">Erro: ' + esc(error.message) + '</div>';
      }
    }
    loadConversations();
  </script>
</body>
</html>`;
}

adminRouter.get("/admin", (_req, res) => {
  res.type("html").send(pageShell(`
  <main>
    <div class="leftCol">
      <section class="panel">
        <h2>Leads quentes <span id="hotLeadsStatus"></span></h2>
        <div id="hotLeads" class="queue"></div>
      </section>
      <section class="panel">
        <h2>Conversas recentes <span id="auroraStatus"></span></h2>
        <div id="conversations" class="list"></div>
      </section>
    </div>
    <div class="rightCol">
      <section class="panel">
        <h2>Detalhes</h2>
        <div id="details"><div class="messages">Selecione uma conversa.</div></div>
      </section>
    </div>
  </main>`));
});

adminRouter.get("/admin/leads", async (req, res, next) => {
  try {
    if (!requireAdminAuth(req, res)) return;

    const leads = await leadService.listLeads();
    res.json({ leads });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/leads/hot", async (req, res, next) => {
  try {
    if (!requireAdminAuth(req, res)) return;

    const leads = await leadService.listHotLeads();
    res.json({
      leads: leads.map((lead) => ({
        id: lead.id,
        score: lead.score,
        status: lead.status,
        updatedAt: lead.updatedAt,
        contact: {
          name: lead.contact.name,
          company: lead.contact.company,
          phone: maskPhone(lead.contact.phone)
        },
        name: lead.name,
        company: lead.company,
        desiredService: lead.desiredService,
        budget: lead.budget,
        urgency: lead.urgency,
        notes: lead.notes
      }))
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/conversations", async (req, res, next) => {
  try {
    if (!requireAdminAuth(req, res)) return;

    const conversations = await conversationService.listRecentConversations();
    res.json({
      conversations: conversations.map((conversation) => {
        const lead = conversation.contact.leads[0];
        const latestUserMessage = conversation.messages.find((message) => message.role === "USER")?.content;

        return {
          id: conversation.id,
          status: conversation.status,
          updatedAt: conversation.updatedAt,
          contact: {
            name: conversation.contact.name,
            company: conversation.contact.company,
            phone: maskPhone(conversation.contact.phone)
          },
          lead,
          latestUserMessage,
          summary: conversation.summary,
          missing: qualificationMissing(conversation.contact, lead)
        };
      })
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/conversations/:id", async (req, res, next) => {
  try {
    if (!requireAdminAuth(req, res)) return;

    const conversation = await conversationService.getConversation(req.params.id);
    if (!conversation) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const lead = conversation.contact.leads[0];
    res.json({
      conversation: {
        id: conversation.id,
        status: conversation.status,
        summary: conversation.summary,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        contact: {
          name: conversation.contact.name,
          company: conversation.contact.company,
          phone: maskPhone(conversation.contact.phone)
        },
        lead,
        missing: qualificationMissing(conversation.contact, lead),
        messages: conversation.messages.map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content,
          createdAt: message.createdAt
        }))
      }
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/settings/aurora", async (req, res, next) => {
  try {
    if (!requireAdminAuth(req, res)) return;

    const enabled = await appSettingService.getBoolean("aurora_enabled", true);
    res.json({ enabled });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/admin/settings/aurora", async (req, res, next) => {
  try {
    if (!requireAdminAuth(req, res)) return;

    const enabled = Boolean(req.body?.enabled);
    await appSettingService.setBoolean("aurora_enabled", enabled);
    res.json({ enabled });
  } catch (error) {
    next(error);
  }
});
