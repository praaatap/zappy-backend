import { motion } from 'framer-motion';

const integrations = [
  { name: 'Slack', icon: '💬', category: 'Communication' },
  { name: 'Discord', icon: '🎮', category: 'Communication' },
  { name: 'Email', icon: '📧', category: 'Communication' },
  { name: 'Gmail', icon: '📬', category: 'Communication' },
  { name: 'GitHub', icon: '🐙', category: 'Development' },
  { name: 'GitLab', icon: '🦊', category: 'Development' },
  { name: 'Jira', icon: '📋', category: 'Development' },
  { name: 'Linear', icon: '⚡', category: 'Development' },
  { name: 'Google Sheets', icon: '📊', category: 'Productivity' },
  { name: 'Google Calendar', icon: '📅', category: 'Productivity' },
  { name: 'Google Drive', icon: '📁', category: 'Productivity' },
  { name: 'Notion', icon: '📝', category: 'Productivity' },
  { name: 'Trello', icon: '📌', category: 'Productivity' },
  { name: 'Asana', icon: '✅', category: 'Productivity' },
  { name: 'Dropbox', icon: '📦', category: 'Storage' },
  { name: 'AWS S3', icon: '☁️', category: 'Storage' },
  { name: 'HTTP/Webhook', icon: '🌐', category: 'Custom' },
  { name: 'Custom Code', icon: '💻', category: 'Custom' },
  { name: 'Stripe', icon: '💳', category: 'Payments' },
  { name: 'Twilio', icon: '📱', category: 'Messaging' },
];

export function Integrations() {
  const categories = [...new Set(integrations.map(i => i.category))];

  return (
    <section id="integrations" className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="badge mb-4">20+ Integrations</span>
          <h2 className="section-title">Connect Everything</h2>
          <p className="section-subtitle">
            OAuth2 secured integrations with automatic token refresh and error handling
          </p>
        </motion.div>

        <div className="space-y-12">
          {categories.map((category, idx) => (
            <motion.div
              key={category}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
            >
              <h3 className="text-2xl font-bold mb-6">{category}</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {integrations
                  .filter(i => i.category === category)
                  .map((integration) => (
                    <motion.div
                      key={integration.name}
                      whileHover={{ scale: 1.1, y: -5 }}
                      className="p-6 rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] text-center cursor-pointer card-hover"
                    >
                      <div className="text-4xl mb-3">{integration.icon}</div>
                      <div className="font-medium">{integration.name}</div>
                    </motion.div>
                  ))}
              </div>
            </motion.div>
          ))}
        </div>

        {/* OAuth Flow */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-20 glass rounded-2xl p-8"
        >
          <h3 className="text-3xl font-bold mb-8 text-center">OAuth2 Flow</h3>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              { step: '1', title: 'User Clicks', desc: 'Connect integration button' },
              { step: '2', title: 'OAuth Redirect', desc: 'Authorize with provider' },
              { step: '3', title: 'Callback', desc: 'Exchange code for tokens' },
              { step: '4', title: 'Connected', desc: 'Tokens encrypted & stored' }
            ].map((item) => (
              <motion.div
                key={item.step}
                whileHover={{ scale: 1.05 }}
                className="relative p-6 rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))]"
              >
                <div className="absolute -top-4 -left-4 w-10 h-10 gradient-bg rounded-full flex items-center justify-center text-white font-bold">
                  {item.step}
                </div>
                <h4 className="text-lg font-bold mt-4 mb-2">{item.title}</h4>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
