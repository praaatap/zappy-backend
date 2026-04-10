import { motion } from 'framer-motion';
import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

const endpoints = [
  {
    category: 'Workflows',
    items: [
      { method: 'GET', path: '/api/v1/workflows', desc: 'List all workflows' },
      { method: 'POST', path: '/api/v1/workflows', desc: 'Create new workflow' },
      { method: 'GET', path: '/api/v1/workflows/:id', desc: 'Get workflow details' },
      { method: 'PUT', path: '/api/v1/workflows/:id', desc: 'Update workflow' },
      { method: 'DELETE', path: '/api/v1/workflows/:id', desc: 'Delete workflow' },
    ]
  },
  {
    category: 'AI Features',
    items: [
      { method: 'POST', path: '/api/v1/ai/generate', desc: 'Generate workflow from prompt' },
      { method: 'POST', path: '/api/v1/ai/debug', desc: 'Debug failed execution' },
      { method: 'POST', path: '/api/v1/ai/optimize/:id', desc: 'Optimize workflow' },
      { method: 'POST', path: '/api/v1/ai/test-payload/:id', desc: 'Generate test payload' },
    ]
  },
  {
    category: 'Executions',
    items: [
      { method: 'GET', path: '/api/v1/executions', desc: 'List execution history' },
      { method: 'GET', path: '/api/v1/executions/:id', desc: 'Get execution details' },
      { method: 'POST', path: '/api/v1/executions/:id/retry', desc: 'Retry failed execution' },
    ]
  },
  {
    category: 'Integrations',
    items: [
      { method: 'GET', path: '/api/v1/integrations', desc: 'List integrations' },
      { method: 'POST', path: '/api/v1/integrations/:service/connect', desc: 'Connect service' },
      { method: 'GET', path: '/api/v1/integrations/:service/oauth/callback', desc: 'OAuth callback' },
    ]
  }
];

const methodColors: Record<string, string> = {
  GET: 'bg-green-500',
  POST: 'bg-blue-500',
  PUT: 'bg-yellow-500',
  DELETE: 'bg-red-500',
  PATCH: 'bg-purple-500',
};

export function API() {
  const [copied, setCopied] = useState(false);

  const exampleCode = `// Create a workflow
const response = await fetch('http://localhost:5000/api/v1/workflows', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_TOKEN'
  },
  body: JSON.stringify({
    name: 'Email to Slack Notifier',
    trigger: { type: 'email' },
    actions: [
      { 
        type: 'slack', 
        metadata: { 
          webhookUrl: 'https://hooks.slack.com/...',
          message: 'New email: {{subject}}' 
        } 
      }
    ]
  })
});

const data = await response.json();`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(exampleCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section id="api" className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="badge mb-4">RESTful API</span>
          <h2 className="section-title">API Reference</h2>
          <p className="section-subtitle">
            Comprehensive REST API with 50+ endpoints for complete automation control
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-12">
          {/* Endpoints */}
          <div className="space-y-8">
            {endpoints.map((category, idx) => (
              <motion.div
                key={category.category}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
              >
                <h3 className="text-2xl font-bold mb-4">{category.category}</h3>
                <div className="space-y-3">
                  {category.items.map((endpoint) => (
                    <motion.div
                      key={endpoint.path}
                      whileHover={{ x: 10 }}
                      className="p-4 rounded-lg bg-[hsl(var(--card))] border border-[hsl(var(--border))]"
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`px-3 py-1 rounded text-white text-sm font-bold ${methodColors[endpoint.method]}`}>
                          {endpoint.method}
                        </span>
                        <code className="text-sm font-mono">{endpoint.path}</code>
                      </div>
                      <p className="text-[hsl(var(--muted-foreground))] text-sm">{endpoint.desc}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>

          {/* Code Example */}
          <div>
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="sticky top-24"
            >
              <div className="glass rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold">Example</h3>
                  <button
                    onClick={copyToClipboard}
                    className="p-2 rounded-lg bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))]"
                  >
                    {copied ? <Check className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
                <pre className="code-block text-xs overflow-x-auto">
                  <code>{exampleCode}</code>
                </pre>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
