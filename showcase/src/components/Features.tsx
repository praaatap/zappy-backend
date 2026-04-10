import { motion } from 'framer-motion';
import { 
  Workflow, Shield, Brain, Zap, Clock, GitBranch, 
  Database, Webhook, Search, MessageSquare, TrendingUp,
  Users, DollarSign, Bell, Key, Lock
} from 'lucide-react';

const features = [
  {
    category: 'Core Automation',
    icon: Workflow,
    color: 'from-blue-500 to-cyan-500',
    items: [
      { name: 'Workflow Engine', desc: 'Multi-step automation with 20+ action types', icon: Zap },
      { name: 'Priority Queue', desc: 'Min-heap scheduling (critical → low)', icon: Clock },
      { name: 'Circuit Breakers', desc: 'Per-service failure protection', icon: Shield },
      { name: 'Smart Retries', desc: 'Jittered exponential backoff', icon: GitBranch },
      { name: 'Webhook Triggers', desc: 'HMAC-SHA256 secured endpoints', icon: Webhook },
      { name: 'Cron Scheduler', desc: '5-field cron expressions', icon: Clock },
    ]
  },
  {
    category: 'AI Features',
    icon: Brain,
    color: 'from-purple-500 to-pink-500',
    items: [
      { name: 'AI Generation', desc: 'Natural language → JSON workflows', icon: MessageSquare },
      { name: 'AI Action', desc: 'LLM inference as workflow step', icon: Brain },
      { name: 'AI Debugging', desc: 'Analyze failures & suggest fixes', icon: Search },
      { name: 'AI Optimization', desc: 'Performance suggestions', icon: TrendingUp },
      { name: 'Vector Search', desc: 'Pinecone semantic search', icon: Database },
      { name: 'Multi-AI', desc: 'Groq + Gemini + OpenAI fallback', icon: Brain },
    ]
  },
  {
    category: 'Enterprise',
    icon: Users,
    color: 'from-green-500 to-emerald-500',
    items: [
      { name: 'Team Workspaces', desc: 'Shared workspaces with roles', icon: Users },
      { name: 'Usage Quotas', desc: 'Plan-based limits enforcement', icon: Database },
      { name: 'Error Notifications', desc: 'Email/Slack/webhook alerts', icon: Bell },
      { name: 'API Key Auth', desc: 'SHA-256 hashed keys', icon: Key },
      { name: 'Rate Limiting', desc: 'Per-user & per-endpoint', icon: Lock },
      { name: 'Stripe Billing', desc: 'Subscription management', icon: DollarSign },
    ]
  }
];

export function Features() {
  return (
    <section id="features" className="py-20 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="badge mb-4">30+ Features</span>
          <h2 className="section-title">Everything You Need</h2>
          <p className="section-subtitle">
            From core automation to AI-powered optimization, we've got you covered
          </p>
        </motion.div>

        {/* Feature Categories */}
        <div className="space-y-20">
          {features.map((category, catIdx) => (
            <motion.div
              key={category.category}
              initial={{ opacity: 0, x: catIdx % 2 === 0 ? -50 : 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              {/* Category Header */}
              <div className="flex items-center gap-4 mb-8">
                <div className={`p-3 rounded-xl bg-gradient-to-r ${category.color}`}>
                  <category.icon className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-3xl font-bold">{category.category}</h3>
              </div>

              {/* Feature Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {category.items.map((feature, idx) => (
                  <motion.div
                    key={feature.name}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.1 }}
                    whileHover={{ scale: 1.05, y: -10 }}
                    className="feature-card"
                  >
                    <div className={`inline-flex p-3 rounded-lg bg-gradient-to-r ${category.color} mb-4`}>
                      <feature.icon className="w-6 h-6 text-white" />
                    </div>
                    <h4 className="text-xl font-semibold mb-2">{feature.name}</h4>
                    <p className="text-[hsl(var(--muted-foreground))]">{feature.desc}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
