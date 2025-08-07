# PDF Viewer with PDF.js

A modern PDF viewer web application built with React, Tailwind CSS, and PDF.js library, containerized with Docker.

## Features

- 📄 View PDF files uploaded from your device
- 🌐 Load PDFs from URLs
- 🔍 Zoom in/out functionality
- 📖 Page navigation
- 📱 Responsive design
- 🐳 Docker containerized

## Quick Start with Docker

### Using Docker Compose (Recommended)

1. Clone or download this repository
2. Navigate to the project directory
3. Run the application:

```bash
docker-compose up --build
```

4. Open your browser and go to `http://localhost:3000`

### Using Docker directly

1. Build the Docker image:
```bash
docker build -t pdf-viewer .
```

2. Run the container:
```bash
docker run -p 3000:3000 pdf-viewer
```

3. Open your browser and go to `http://localhost:3000`

## Development

If you want to run the application locally for development:

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser and go to `http://localhost:5173`

## Usage

1. **Upload a PDF file**: Click "Upload File" and select a PDF from your device
2. **Load from URL**: Click "Load from URL" and enter a PDF URL
3. **Navigate**: Use the Previous/Next buttons to move between pages
4. **Zoom**: Use the Zoom In/Out buttons to adjust the view

## Technologies Used

- **React 18** - Frontend framework
- **Tailwind CSS** - Styling
- **PDF.js** - PDF rendering library
- **Vite** - Build tool and dev server
- **Docker** - Containerization

## License

MIT
