# ViewPulse — YouTube Channel Analytics Dashboard

A modern web application for exploring and visualizing YouTube channel performance, video engagement metrics, and audience activity patterns. Built with React, TypeScript, and Vite, paired with a Node/Bun backend server and built-in sample datasets.

## Features

- **Channel Discovery & Profile Overview:** Search or select channels (`ChannelInputHero`, `ChannelProfileCard`) and view key performance indicators (`StatsOverview`) with interactive loading states (`LoadingScanner`).
- **Interactive Analytics & Data Visualizations:**
  - **Engagement & Performance:** Engagement bar charts, engagement composition breakdowns, scatter plots, and top-performing video comparisons (`EngagementBarChart`, `EngagementComposition`, `ScatterPlot`, `TopVideosBarChart`).
  - **Content & Timing Insights:** Video duration distribution (`DurationDonutChart`), metric distributions (`HistogramChart`), and hourly view activity patterns (`HourlyViewsChart`).
- **Video Data Table:** Inspect, sort, and compare individual video metrics in a structured tabular view (`VideoTable`).
- **Sample Data & Analysis Utilities:** Includes pre-configured sample channel data (`src/data/sampleChannels.ts`) and custom analytics/math utilities (`src/utils/analyzer.ts`, `src/utils/trig.ts`, `src/utils/animation.ts`).

## Tech Stack

- **Frontend:** React, TypeScript, Vite, CSS
- **Backend / Runtime:** Node.js / Bun (`server.ts`)
- **Tooling & Prototyping:** Python prototype assets (`public/assets/aistudio/`)

## Project Structure

```text
Website/
├── public/
│   └── assets/
│       └── aistudio/
│           ├── prototype_00ebb0a7.py
│           └── screenshot_2026-11-01_17-50-34_4abe3c99.png
├── src/
│   ├── components/
│   │   ├── Charts/
│   │   │   ├── DurationDonutChart.tsx
│   │   │   ├── EngagementBarChart.tsx
│   │   │   ├── EngagementComposition.tsx
│   │   │   ├── HistogramChart.tsx
│   │   │   ├── HourlyViewsChart.tsx
│   │   │   ├── ScatterPlot.tsx
│   │   │   └── TopVideosBarChart.tsx
│   │   ├── ChannelInputHero.tsx
│   │   ├── ChannelProfileCard.tsx
│   │   ├── Header.tsx
│   │   ├── LoadingScanner.tsx
│   │   ├── StatsOverview.tsx
│   │   ├── VideoTable.tsx
│   │   └── ViewPulseLogo.tsx
│   ├── data/
│   │   └── sampleChannels.ts
│   ├── types/
│   │   └── youtube.ts
│   ├── utils/
│   │   ├── analyzer.ts
│   │   ├── animation.ts
│   │   └── trig.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example
├── .gitignore
├── bun.lock
├── index.html
├── metadata.json
├── package.json
├── package-lock.json
├── README.md
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

## Getting Started

### Prerequisites

- **Node.js** (v18 or higher) or **Bun**
- Required API keys or environment variables as specified in `.env.example`

### Installation

1. Clone the repository and navigate into the project directory:
   ```bash
   git clone https://github.com/m3lwyn404/ViewPulse.git
   cd Website
   ```

2. Install dependencies using `npm` or `bun`:
   ```bash
   npm install
   # or
   bun install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and fill in your required API keys and configuration settings.

### Running the Application

Start the development server (refer to `package.json` for exact script names):

```bash
npm run dev
# or
bun run dev
```

If running the backend server (`server.ts`) separately, execute the corresponding start script defined in `package.json`.

## Configuration & Notes

- **Environment Variables:** Check `.env.example` for all required environment keys. Ensure `.env` remains excluded from version control via `.gitignore`.
- **Prototype & Reference Assets:** `public/assets/aistudio/` houses an initial Python prototype (`prototype_00ebb0a7.py`) and a UI screenshot (`screenshot_2026-11-01_17-50-34_4abe3c99.png`).

## Contributing

Contributions, issues, and feature requests are welcome. Feel free to open an issue or submit a pull request.

## License

This project is licensed under the MIT License. See the `LICENSE` file for details.
