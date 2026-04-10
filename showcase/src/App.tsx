import { useState } from 'react'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Zap, Code, Database, Shield, Brain, Globe, Check,
  Sun, Moon, Cpu, Webhook
} from 'lucide-react'

// ────────────────────────────────────────────────────────────────────
// DATA: Complete backend information
// ────────────────────────────────────────────────────────────────────

const stats = [
  { label: 'API Endpoints', value: '57+', icon: Globe, color: 'from-blue-500 to-cyan-500' },
  { label: 'Action Types', value: '16', icon: Code, color: 'from-purple-500 to-pink-500' },
  { label: 'Database Tables', value: '15', icon: Database, color: 'from-emerald-500 to-green-500' },
  { label: 'Integrations', value: '8+', icon: Webhook, color: 'from-orange-500 to-red-500' },
  { label: 'AI Providers', value: '3', icon: Brain, color: 'from-indigo-500 to-purple-500' },
  { label: 'Test Coverage', value: '94%', icon: Check, color: 'from-teal-500 to-cyan-500' },
]

const features = [
  {
    category: 'Core Engine',
    icon: Cpu,
    color: 'from-blue-500 to-cyan-500',
    items: [
      { name: 'Execution Agent', desc: 'Orchestrates workflow execution with BullMQ queues', detail: 'Max 10 concurrent runs, 1 per zap' },
      { name: 'Priority Queue', desc: 'Min-heap scheduling with 4 priority levels', detail: 'critical > high > normal > low' },
      { name: 'Circuit Breakers', desc: 'Per-service failure protection', detail: '5 failures → trip, 60s recovery' },
      { name: 'Smart Retries', desc: 'Jittered exponential backoff', detail: 'HTTP: 2 retries, network/5xx only' },
      { name: '16 Action Handlers', desc: 'Slack, Discord, Email, HTTP, Code, Storage, Loop, AI...', detail: 'All with timeout + retry' },
      { name: 'Workflow Versioning', desc: 'Draft/publish with version history', detail: 'Track changes over time' },
    ]
  },
  {
    category: 'AI Features',
    icon: Brain,
    color: 'from-purple-500 to-pink-500',
    items: [
      { name: 'Workflow Generation', desc: 'Natural language → JSON workflow', detail: 'Groq Llama 3, Gemini, GPT-4' },
      { name: 'AI Debugging', desc: 'Analyze failed executions', detail: 'Root cause + fix suggestions' },
      { name: 'Workflow Optimization', desc: 'Performance improvement suggestions', detail: 'Reduce API calls, add error handling' },
      { name: 'Test Payload Generation', desc: 'Auto-generate realistic test data', detail: 'Context-aware payloads' },
      { name: 'Multi-Provider Fallback', desc: 'Automatic failover between 3 AI providers', detail: 'Groq → Gemini → OpenAI' },
      { name: 'Vector Template Search', desc: 'Semantic search via Pinecone', detail: 'Find templates by description' },
    ]
  },
  {
    category: 'Security',
    icon: Shield,
    color: 'from-emerald-500 to-green-500',
    items: [
      { name: 'Dual Authentication', desc: 'Clerk JWT + API Key (SHA-256)', detail: 'Try API key first, then JWT' },
      { name: 'HMAC Webhook Verification', desc: 'SHA-256 signature validation', detail: 'Per-zap webhook secrets' },
      { name: 'AES-256-GCM Encryption', desc: 'OAuth token encryption at rest', detail: '32-byte encryption key' },
      { name: 'Rate Limiting', desc: 'Global + per-endpoint limits', detail: 'Auth: 5/15min, Webhooks: 100/min' },
      { name: 'IP Whitelisting', desc: 'Restrict webhooks by IP/CIDR', detail: 'Supports 192.168.1.0/24 notation' },
      { name: 'Audit Logging', desc: 'Complete operation trail', detail: 'Create, update, delete, execute' },
    ]
  }
]

const apiRoutes = [
  { group: 'Auth', routes: [
    { method: 'GET', path: '/api/v1/auth/me', desc: 'Current user profile' },
    { method: 'PUT', path: '/api/v1/auth/profile', desc: 'Update profile' },
    { method: 'POST', path: '/api/v1/auth/webhook', desc: 'Clerk user sync' },
  ]},
  { group: 'Workflows', routes: [
    { method: 'GET', path: '/api/v1/workflows', desc: 'List all workflows' },
    { method: 'POST', path: '/api/v1/workflows', desc: 'Create workflow' },
    { method: 'PUT', path: '/api/v1/workflows/:id', desc: 'Update workflow' },
    { method: 'DELETE', path: '/api/v1/workflows/:id', desc: 'Delete workflow' },
    { method: 'POST', path: '/api/v1/workflows/bulk/toggle', desc: 'Bulk toggle' },
    { method: 'POST', path: '/api/v1/workflows/bulk/delete', desc: 'Bulk delete' },
    { method: 'POST', path: '/api/v1/workflows/export/:id', desc: 'Export as JSON' },
    { method: 'POST', path: '/api/v1/workflows/import', desc: 'Import from JSON' },
  ]},
  { group: 'AI', routes: [
    { method: 'POST', path: '/api/v1/ai/generate', desc: 'Generate workflow' },
    { method: 'POST', path: '/api/v1/ai/debug', desc: 'Debug execution' },
    { method: 'POST', path: '/api/v1/ai/optimize/:zapId', desc: 'Optimize workflow' },
    { method: 'POST', path: '/api/v1/ai/test-payload/:zapId', desc: 'Generate test payload' },
  ]},
  { group: 'Executions', routes: [
    { method: 'GET', path: '/api/v1/executions', desc: 'List executions' },
    { method: 'GET', path: '/api/v1/executions/:runId', desc: 'Get execution detail' },
    { method: 'POST', path: '/api/v1/executions/:runId/retry', desc: 'Retry failed run' },
  ]},
]

const dbTables = [
  { name: 'users', desc: 'User profiles with plan & quota', cols: 'id, name, email, plan, usageQuota' },
  { name: 'teams', desc: 'Team workspaces', cols: 'id, name, ownerId, plan' },
  { name: 'integrations', desc: 'OAuth tokens per service', cols: 'id, userId, service, accessToken' },
  { name: 'zaps', desc: 'Workflow definitions', cols: 'id, name, status, userId, version' },
  { name: 'triggers', desc: 'Trigger configurations', cols: 'id, zapId, type, metadata' },
  { name: 'actions', desc: 'Ordered action steps', cols: 'id, zapId, type, sortingOrder' },
  { name: 'zap_runs', desc: 'Execution history', cols: 'id, zapId, status, durationMs' },
  { name: 'workflow_versions', desc: 'Version history', cols: 'id, zapId, version, isPublished' },
  { name: 'webhook_logs', desc: 'Webhook delivery logs', cols: 'id, zapId, payload, delivered' },
  { name: 'error_notifications', desc: 'Failure alerts', cols: 'id, zapId, errorMessage, notifiedVia' },
  { name: 'api_keys', desc: 'SHA-256 hashed API keys', cols: 'id, userId, keyHash, name' },
  { name: 'audit_logs', desc: 'Operation trail', cols: 'id, userId, zapId, action, entity' },
  { name: 'subscriptions', desc: 'Stripe billing records', cols: 'id, userId, stripeCustomerId, plan' },
  { name: 'dead_letter_queue', desc: 'Failed webhook deliveries', cols: 'id, zapId, error, retryCount' },
]

const integrations = [
  { name: 'Slack', icon: '💬', methods: ['OAuth', 'Webhook'] },
  { name: 'Discord', icon: '🎮', methods: ['Webhook URL'] },
  { name: 'GitHub', icon: '🐙', methods: ['OAuth', 'Token'] },
  { name: 'Google', icon: '🔵', methods: ['OAuth'], services: 'Sheets, Gmail, Calendar, Drive' },
  { name: 'Notion', icon: '📝', methods: ['Access Token'] },
  { name: 'Jira', icon: '📋', methods: ['Email + API Token'] },
  { name: 'Trello', icon: '📌', methods: ['OAuth Token'] },
  { name: 'Email', icon: '📧', methods: ['API Key (Resend)'] },
]

const actionTypes = [
  { name: 'slack', desc: 'Send Slack message via webhook', timeout: '10s' },
  { name: 'discord', desc: 'Send Discord message via webhook', timeout: '10s' },
  { name: 'email', desc: 'Send email via Resend API', timeout: '15s' },
  { name: 'http', desc: 'Make arbitrary HTTP request', timeout: '20s' },
  { name: 'code', desc: 'Execute JavaScript in VM2 sandbox', timeout: '30s' },
  { name: 'storage', desc: 'Redis key-value operations', timeout: '5s' },
  { name: 'loop', desc: 'Iterate over array with sub-actions', timeout: '300s' },
  { name: 'subzap', desc: 'Trigger another zap', timeout: '10s' },
  { name: 'delay', desc: 'Sleep for N seconds (max 300)', timeout: '310s' },
  { name: 'condition', desc: 'Branch logic (eq/neq/gt/lt/etc)', timeout: '1s' },
  { name: 'filter', desc: 'Pass/fail without halting', timeout: '1s' },
  { name: 'transform', desc: 'Field mapping with interpolation', timeout: '1s' },
  { name: 'log', desc: 'Structured logging', timeout: '500ms' },
  { name: 'set_variable', desc: 'Set pipeline context variable', timeout: '1s' },
  { name: 'ai', desc: 'Multi-provider AI inference', timeout: '30s' },
]

const workers = [
  { name: 'ZapWorker', queue: 'zap-execution', desc: 'Processes zap execution jobs', concurrency: 5 },
  { name: 'SystemWorker', queue: 'system-jobs', desc: 'Cleanup old runs, retry failed', concurrency: 1 },
  { name: 'SchedulerWorker', queue: 'zap-scheduler', desc: 'Cron-based scheduled zaps', concurrency: 1 },
  { name: 'RetryWorker', queue: 'Manual interval', desc: 'Retry failed runs every 5min', concurrency: 'N/A' },
  { name: 'CleanupWorker', queue: 'Manual interval', desc: 'Delete old runs daily', concurrency: 'N/A' },
]

// ────────────────────────────────────────────────────────────────────
// COMPONENTS
// ────────────────────────────────────────────────────────────────────

function Navbar() {
  const { theme, toggleTheme } = useTheme()
  const [scrolled, setScrolled] = useState(false)

  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', () => setScrolled(window.scrollY > 50))
  }

  const links = [
    { name: 'Overview', href: '#overview' },
    { name: 'Features', href: '#features' },
    { name: 'API', href: '#api' },
    { name: 'Database', href: '#database' },
    { name: 'AI', href: '#ai' },
    { name: 'Actions', href: '#actions' },
  ]

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? 'glass shadow-lg' : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <a href="#" className="flex items-center gap-3">
            <div className="w-10 h-10 gradient-bg rounded-xl flex items-center justify-center shadow-lg">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold">Zappy <span className="gradient-text">Backend</span></span>
          </a>

          <div className="hidden md:flex items-center gap-8">
            {links.map(link => (
              <a key={link.name} href={link.href} className="nav-link">{link.name}</a>
            ))}
          </div>

          <motion.button
            onClick={toggleTheme}
            className="p-2.5 rounded-xl bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))]"
            whileHover={{ scale: 1.1, rotate: 180 }}
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.3 }}
          >
            <AnimatePresence mode="wait">
              {theme === 'dark' ? (
                <motion.div key="sun" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.3 }}>
                  <Sun className="w-5 h-5" />
                </motion.div>
              ) : (
                <motion.div key="moon" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.3 }}>
                  <Moon className="w-5 h-5" />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </motion.nav>
  )
}

function Hero() {
  return (
    <section id="overview" className="min-h-screen flex items-center justify-center relative overflow-hidden pt-16">
      {/* Animated background */}
      <div className="absolute inset-0 bg-grid opacity-30" />
      <motion.div className="absolute top-20 left-10 w-96 h-96 bg-[var(--gradient-start)]/20 rounded-full blur-3xl" animate={{ scale: [1, 1.3, 1], opacity: [0.2, 0.4, 0.2] }} transition={{ duration: 10, repeat: Infinity }} />
      <motion.div className="absolute bottom-20 right-10 w-96 h-96 bg-[var(--gradient-end)]/20 rounded-full blur-3xl" animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.35, 0.2] }} transition={{ duration: 8, repeat: Infinity }} />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <span className="badge">⚡ Production-Ready Backend API</span>
        </motion.div>

        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-5xl md:text-7xl font-extrabold mb-6 leading-tight">
          AI-Powered<br />
          <span className="gradient-text">Workflow Automation</span>
        </motion.h1>

        <motion.p initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="text-xl md:text-2xl text-[hsl(var(--muted-foreground))] max-w-4xl mx-auto mb-12 leading-relaxed">
          {stats.length} core features • 57+ API endpoints • 15 database tables • 8 integrations • 3 AI providers
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {stats.map((stat, i) => (
            <motion.div key={stat.label} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6 + i * 0.1 }} whileHover={{ scale: 1.05, y: -5 }} className="stat-card">
              <div className={`inline-flex p-2.5 rounded-lg bg-gradient-to-r ${stat.color} mb-3`}>
                <stat.icon className="w-5 h-5 text-white" />
              </div>
              <div className="text-2xl font-bold mb-1">{stat.value}</div>
              <div className="text-xs text-[hsl(var(--muted-foreground))]">{stat.label}</div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="features" className="py-20 bg-[hsl(var(--secondary))]">
      <div className="section-container">
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="badge mb-4">Architecture</span>
          <h2 className="section-title"><span className="gradient-text">Core Features</span></h2>
          <p className="section-subtitle">Enterprise-grade workflow engine with intelligent automation</p>
        </motion.div>

        {features.map((category, idx) => (
          <motion.div key={category.category} initial={{ opacity: 0, y: 50 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: idx * 0.1 }} className="mb-16">
            <div className="flex items-center gap-4 mb-8">
              <div className={`p-3 rounded-xl bg-gradient-to-r ${category.color}`}>
                <category.icon className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-3xl font-bold">{category.category}</h3>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {category.items.map((item, i) => (
                <motion.div key={item.name} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} whileHover={{ y: -8, boxShadow: '0 20px 40px -15px rgb(0 0 0 / 0.2)' }} className="p-6 rounded-2xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] shadow-sm">
                  <h4 className="text-lg font-semibold mb-2">{item.name}</h4>
                  <p className="text-[hsl(var(--muted-foreground))] text-sm mb-3">{item.desc}</p>
                  <div className="text-xs font-mono bg-[hsl(var(--muted))] px-3 py-2 rounded-lg">{item.detail}</div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

function API() {
  const methodColors: Record<string, string> = {
    GET: 'bg-emerald-500', POST: 'bg-blue-500', PUT: 'bg-amber-500', DELETE: 'bg-red-500', PATCH: 'bg-purple-500',
  }

  return (
    <section id="api" className="py-20">
      <div className="section-container">
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="badge mb-4">57+ Endpoints</span>
          <h2 className="section-title"><span className="gradient-text">API Reference</span></h2>
          <p className="section-subtitle">Complete REST API with authentication, validation, and error handling</p>
        </motion.div>

        {apiRoutes.map((group, idx) => (
          <motion.div key={group.group} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: idx * 0.1 }} className="mb-12">
            <h3 className="text-2xl font-bold mb-6">{group.group}</h3>
            <div className="space-y-3">
              {group.routes.map((route) => (
                <motion.div key={route.path} whileHover={{ x: 8 }} className="endpoint-card flex flex-col sm:flex-row sm:items-center gap-4">
                  <span className={`${methodColors[route.method]} text-white text-xs font-bold px-3 py-1.5 rounded-lg min-w-[70px] text-center`}>{route.method}</span>
                  <code className="text-sm font-mono flex-1">{route.path}</code>
                  <span className="text-[hsl(var(--muted-foreground))] text-sm">{route.desc}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

function Database() {
  return (
    <section id="database" className="py-20 bg-[hsl(var(--secondary))]">
      <div className="section-container">
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="badge mb-4">PostgreSQL + Drizzle ORM</span>
          <h2 className="section-title"><span className="gradient-text">Database Schema</span></h2>
          <p className="section-subtitle">15 tables with full relations, indexes, and cascading deletes</p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {dbTables.map((table, i) => (
            <motion.div key={table.name} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} whileHover={{ scale: 1.02 }} className="p-5 rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))]">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-lg font-bold font-mono">{table.name}</h4>
                <Database className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
              </div>
              <p className="text-sm text-[hsl(var(--muted-foreground))] mb-3">{table.desc}</p>
              <code className="text-xs font-mono bg-[hsl(var(--muted))] px-3 py-2 rounded-lg block overflow-x-auto">{table.cols}</code>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

function AI() {
  const providers = [
    { name: 'Groq', model: 'llama3-70b-8192', speed: '<200ms', role: 'Primary', color: 'from-purple-500 to-pink-500' },
    { name: 'Google Gemini', model: 'gemini-1.5-flash', speed: '<500ms', role: 'Fallback 1', color: 'from-blue-500 to-cyan-500' },
    { name: 'OpenAI', model: 'gpt-4', speed: '<1s', role: 'Fallback 2', color: 'from-emerald-500 to-green-500' },
  ]

  return (
    <section id="ai" className="py-20">
      <div className="section-container">
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="badge mb-4">Multi-Provider</span>
          <h2 className="section-title"><span className="gradient-text">AI Integration</span></h2>
          <p className="section-subtitle">3 AI providers with automatic fallback and intelligent routing</p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6 mb-16">
          {providers.map((p, i) => (
            <motion.div key={p.name} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} whileHover={{ scale: 1.05 }} className="p-6 rounded-2xl bg-[hsl(var(--card))] border-2 border-[hsl(var(--border))]">
              <div className={`text-2xl font-bold mb-2 bg-gradient-to-r ${p.color} bg-clip-text text-transparent`}>{p.name}</div>
              <div className="space-y-2 text-sm">
                <div><strong>Model:</strong> <code className="font-mono">{p.model}</code></div>
                <div><strong>Latency:</strong> {p.speed}</div>
                <div><strong>Role:</strong> <span className="badge">{p.role}</span></div>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="glass-card">
          <h3 className="text-2xl font-bold mb-4">AI Features</h3>
          <div className="grid md:grid-cols-2 gap-6">
            {[
              { title: 'Workflow Generation', desc: 'Natural language → JSON workflow structure' },
              { title: 'Debugging', desc: 'Analyze failed executions with fix suggestions' },
              { title: 'Optimization', desc: 'Performance improvement recommendations' },
              { title: 'Test Payloads', desc: 'Auto-generate realistic test data' },
            ].map((f, i) => (
              <div key={f.title} className="flex items-start gap-3">
                <Check className="w-5 h-5 text-emerald-500 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold mb-1">{f.title}</h4>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function Actions() {
  return (
    <section id="actions" className="py-20 bg-[hsl(var(--secondary))]">
      <div className="section-container">
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <span className="badge mb-4">16 Built-in Handlers</span>
          <h2 className="section-title"><span className="gradient-text">Action Types</span></h2>
          <p className="section-subtitle">Every action has timeout, retry, and circuit breaker protection</p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {actionTypes.map((action, i) => (
            <motion.div key={action.name} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.03 }} whileHover={{ scale: 1.03 }} className="p-5 rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))]">
              <div className="flex items-center justify-between mb-3">
                <code className="text-base font-bold font-mono gradient-text">{action.name}</code>
                <span className="badge-warning text-xs">{action.timeout}</span>
              </div>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">{action.desc}</p>
            </motion.div>
          ))}
        </div>

        {/* Workers */}
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mt-16 glass-card">
          <h3 className="text-2xl font-bold mb-6">Background Workers</h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {workers.map((w, i) => (
              <div key={w.name} className="p-5 rounded-xl bg-[hsl(var(--muted))]">
                <h4 className="font-bold mb-2">{w.name}</h4>
                <div className="text-sm space-y-1">
                  <div><strong>Queue:</strong> <code className="font-mono text-xs">{w.queue}</code></div>
                  <div><strong>Concurrency:</strong> {w.concurrency}</div>
                  <div><strong>{w.desc}</strong></div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Integrations */}
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mt-16 glass-card">
          <h3 className="text-2xl font-bold mb-6">Integrations</h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {integrations.map((int, i) => (
              <div key={int.name} className="p-5 rounded-xl bg-[hsl(var(--muted))] text-center">
                <div className="text-4xl mb-3">{int.icon}</div>
                <h4 className="font-bold mb-2">{int.name}</h4>
                <div className="flex flex-wrap gap-1 justify-center mb-2">
                  {int.methods.map(m => <span key={m} className="badge text-xs">{m}</span>)}
                </div>
                {int.services && <p className="text-xs text-[hsl(var(--muted-foreground))]">{int.services}</p>}
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="py-12 border-t border-[hsl(var(--border))] bg-[hsl(var(--secondary))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="w-10 h-10 gradient-bg rounded-xl flex items-center justify-center">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <span className="text-2xl font-bold">Zappy</span>
        </div>
        <p className="text-[hsl(var(--muted-foreground))] mb-6">AI-Powered Workflow Automation Platform</p>
        <div className="flex flex-wrap justify-center gap-4 text-sm text-[hsl(var(--muted-foreground))]">
          <span>57+ Endpoints</span>•<span>15 Tables</span>•<span>16 Actions</span>•<span>8 Integrations</span>•<span>3 AI Providers</span>
        </div>
        <p className="text-sm text-[hsl(var(--muted-foreground))] mt-6">© {new Date().getFullYear()} Zappy Team. Production-Ready.</p>
      </div>
    </footer>
  )
}

// ────────────────────────────────────────────────────────────────────
// APP
// ────────────────────────────────────────────────────────────────────

function App() {
  return (
    <ThemeProvider>
      <div className="min-h-screen">
        <Navbar />
        <Hero />
        <Features />
        <API />
        <Database />
        <AI />
        <Actions />
        <Footer />
      </div>
    </ThemeProvider>
  )
}

export default App
