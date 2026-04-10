import { motion } from 'framer-motion';

export function Architecture() {
  const layers = [
    {
      name: 'Frontend',
      items: ['React Dashboard', 'Workflow Builder', 'API Docs'],
      color: 'from-blue-500 to-cyan-500'
    },
    {
      name: 'API Gateway',
      items: ['Express.js', 'Clerk Auth', 'Rate Limiter', 'Helmet'],
      color: 'from-purple-500 to-pink-500'
    },
    {
      name: 'Core Engine',
      items: ['Execution Agent', 'Priority Queue', '20+ Actions', 'Circuit Breakers'],
      color: 'from-green-500 to-emerald-500'
    },
    {
      name: 'Job Queues',
      items: ['BullMQ', 'Zap Worker', 'System Worker', 'Scheduler'],
      color: 'from-orange-500 to-red-500'
    },
    {
      name: 'AI Services',
      items: ['Groq LPU', 'Google Gemini', 'OpenAI GPT-4', 'Pinecone'],
      color: 'from-indigo-500 to-purple-500'
    },
    {
      name: 'Data Layer',
      items: ['PostgreSQL', 'Redis'],
      color: 'from-teal-500 to-blue-500'
    }
  ];

  return (
    <section id="architecture" className="py-20 bg-[hsl(var(--secondary))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="badge mb-4">System Design</span>
          <h2 className="section-title">Architecture</h2>
          <p className="section-subtitle">
            Production-grade microservices architecture with enterprise reliability
          </p>
        </motion.div>

        <div className="space-y-6">
          {layers.map((layer, idx) => (
            <motion.div
              key={layer.name}
              initial={{ opacity: 0, x: idx % 2 === 0 ? -100 : 100 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: idx * 0.1 }}
              className="relative"
            >
              <div className="glass rounded-2xl p-6">
                <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
                  <div className="flex-shrink-0">
                    <div className={`px-6 py-3 rounded-xl gradient-bg text-white font-bold text-lg`}>
                      {layer.name}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {layer.items.map((item) => (
                      <motion.span
                        key={item}
                        whileHover={{ scale: 1.1 }}
                        className="px-4 py-2 rounded-lg bg-[hsl(var(--card))] border border-[hsl(var(--border))] font-medium"
                      >
                        {item}
                      </motion.span>
                    ))}
                  </div>
                </div>
              </div>
              {idx < layers.length - 1 && (
                <div className="flex justify-center my-2">
                  <div className="w-0.5 h-8 bg-gradient-to-b from-[var(--gradient-start)] to-[var(--gradient-end)]" />
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
