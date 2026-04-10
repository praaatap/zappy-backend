import { motion } from 'framer-motion';
import { Brain, Sparkles, MessageSquare, Search } from 'lucide-react';

export function AI() {
  const aiFeatures = [
    {
      icon: MessageSquare,
      title: 'Natural Language Generation',
      desc: 'Describe your workflow in plain English, AI builds it instantly',
      example: '"When I get a new email, send it to Slack and add to Google Sheets"',
      color: 'from-purple-500 to-pink-500'
    },
    {
      icon: Brain,
      title: 'Multi-Provider AI',
      desc: 'Groq (fastest), Gemini (best quality), OpenAI (reliable fallback)',
      example: 'Automatic failover ensures your workflows never stop running',
      color: 'from-blue-500 to-cyan-500'
    },
    {
      icon: Sparkles,
      title: 'AI Debugging',
      desc: 'Analyze failed executions and get intelligent fix suggestions',
      example: 'Root cause analysis + specific recommendations in seconds',
      color: 'from-green-500 to-emerald-500'
    },
    {
      icon: Search,
      title: 'Semantic Search',
      desc: 'Find templates using natural language with vector embeddings',
      example: 'Search: "automate my e-commerce order processing"',
      color: 'from-orange-500 to-red-500'
    }
  ];

  return (
    <section id="ai" className="py-20 bg-[hsl(var(--secondary))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="badge mb-4">Powered by AI</span>
          <h2 className="section-title">AI Superpowers</h2>
          <p className="section-subtitle">
            8 AI-powered features that make automation intelligent and effortless
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-8 mb-16">
          {aiFeatures.map((feature, idx) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              whileHover={{ scale: 1.03 }}
              className="feature-card"
            >
              <div className={`inline-flex p-4 rounded-xl bg-gradient-to-r ${feature.color} mb-4`}>
                <feature.icon className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold mb-2">{feature.title}</h3>
              <p className="text-[hsl(var(--muted-foreground))] mb-4">{feature.desc}</p>
              <div className="p-4 rounded-lg bg-[hsl(var(--code-bg))] text-sm font-mono">
                {feature.example}
              </div>
            </motion.div>
          ))}
        </div>

        {/* AI Providers */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="glass rounded-2xl p-8"
        >
          <h3 className="text-3xl font-bold mb-6 text-center">AI Provider Fallback</h3>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { name: 'Groq', model: 'Llama 3 70B', speed: '<200ms', color: 'from-purple-500 to-pink-500', primary: true },
              { name: 'Google Gemini', model: '1.5 Flash', speed: '<500ms', color: 'from-blue-500 to-cyan-500' },
              { name: 'OpenAI', model: 'GPT-4', speed: '<1s', color: 'from-green-500 to-emerald-500' }
            ].map((provider, idx) => (
              <motion.div
                key={provider.name}
                whileHover={{ scale: 1.05 }}
                className={`relative p-6 rounded-xl bg-[hsl(var(--card))] border-2 ${
                  provider.primary ? 'border-[var(--gradient-start)]' : 'border-[hsl(var(--border))]'
                }`}
              >
                {provider.primary && (
                  <span className="absolute -top-3 left-1/2 transform -translate-x-1/2 badge">
                    Primary
                  </span>
                )}
                <div className={`text-2xl font-bold mb-2 bg-gradient-to-r ${provider.color} bg-clip-text text-transparent`}>
                  {provider.name}
                </div>
                <div className="space-y-2 text-sm">
                  <p><strong>Model:</strong> {provider.model}</p>
                  <p><strong>Latency:</strong> {provider.speed}</p>
                  <p><strong>Role:</strong> {idx === 0 ? 'Primary' : idx === 1 ? 'Fallback 1' : 'Fallback 2'}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
