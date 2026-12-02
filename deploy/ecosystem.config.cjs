// ==============================================================================
// SIGETRAP - Configuración PM2 para Servidor Linux UFPS (Sin Docker)
// Uso: pm2 start deploy/ecosystem.config.cjs --env production && pm2 save
// ==============================================================================

module.exports = {
  apps: [
    {
      name: 'sigetrap-web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3000',
      cwd: '/opt/sigetrap',
      instances: 'max',
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      out_file: '/var/log/sigetrap/pm2-out.log',
      error_file: '/var/log/sigetrap/pm2-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
    },
  ],
};
