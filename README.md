# Deal Command — Facturación & CRM

Dashboard de facturación con CRM integrado para gestión de deals inmobiliarios.

## Funcionalidades

- **Dashboard** — KPIs, gráficos mensuales, donut por categoría, resumen de pipeline
- **Facturación** — CRUD de facturas con filtros por año, mes y categoría
- **CRM** — Tablero Kanban con 6 estados, alertas automáticas, detalle de deals
- **Mi Parte** — Cálculo escalonado de participación (10% / 15% / 20%)
- **Export/Import** — Backup y restauración de datos en JSON

## Deploy en Vercel (paso a paso)

### Opción A: Desde GitHub (recomendada)

1. Creá un repositorio en GitHub y subí estos archivos
2. Andá a [vercel.com](https://vercel.com) y logueate con tu cuenta de GitHub
3. Hacé click en **"Add New Project"**
4. Seleccioná el repositorio que acabás de crear
5. Vercel detecta automáticamente que es Vite — dejá todo default
6. Click en **"Deploy"**
7. En 1-2 minutos tenés tu URL tipo `deal-command.vercel.app`

### Opción B: Desde la terminal (si tenés Node.js)

```bash
# 1. Instalar Vercel CLI
npm install -g vercel

# 2. Desde la carpeta del proyecto
cd deal-command
npm install
vercel

# Seguir las instrucciones en pantalla
```

## Desarrollo local

```bash
npm install
npm run dev
```

Se abre en `http://localhost:5173`

## Notas importantes

- Los datos se guardan en **localStorage** del navegador (cada navegador/dispositivo tiene sus propios datos)
- Usá **Exportar Backup** para compartir datos entre dispositivos o hacer respaldos
- Para compartir datos entre vos y otra persona, uno exporta el JSON y el otro lo importa

## Estructura

```
deal-command/
├── index.html          # Entry point
├── package.json        # Dependencies
├── vite.config.js      # Vite config
└── src/
    ├── main.jsx        # React mount
    └── App.jsx         # Toda la app
```
