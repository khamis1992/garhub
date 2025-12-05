# GarHub Frontend

Professional automotive parts marketplace frontend built with React, TypeScript, and Tailwind CSS.

## Features

### 🚀 Core Features
- **Multi-language Support**: Arabic (RTL) and English (LTR)
- **Responsive Design**: Mobile-first approach with desktop optimization
- **Real-time Updates**: WebSocket integration for live inventory and notifications
- **Advanced Search**: VIN decoding, part compatibility checking, and faceted search
- **B2B Focus**: Dealer inventory management, bulk operations, and analytics
- **Authentication**: Enterprise-grade auth with 2FA support
- **Performance**: Code splitting, lazy loading, and optimized rendering

### 🎨 UI/UX Features
- **Design System**: Consistent components with accessibility support
- **Dark/Light Themes**: User preference persistence
- **Smooth Animations**: Page transitions and micro-interactions
- **Error Boundaries**: Graceful error handling and recovery
- **Loading States**: Skeleton screens and progress indicators
- **Accessibility**: WCAG 2.1 AA compliance throughout

## Technology Stack

### Core Technologies
- **React 18+**: Latest React features with strict TypeScript
- **TypeScript**: Full type safety and developer experience
- **Vite**: Fast development and optimized builds
- **Tailwind CSS**: Utility-first styling with custom design tokens

### State Management & Data
- **Zustand**: Lightweight state management with persistence
- **React Query**: Server state management and caching
- **React Hook Form**: Performant forms with validation

### Routing & Navigation
- **React Router v6**: Modern routing with lazy loading
- **Protected Routes**: Role-based access control
- **Navigation Guards**: Authentication and permission checks

### API Integration
- **Axios**: HTTP client with interceptors and error handling
- **WebSocket**: Real-time data synchronization
- **File Upload**: Chunked uploads with progress tracking

### Development & Build
- **ESLint + Prettier**: Code quality and formatting
- **Vitest**: Unit testing framework
- **TypeScript**: Strict type checking
- **Hot Reload**: Fast development experience

## Project Structure

```
frontend/
├── public/
│   ├── index.html
│   ├── locales/
│   │   ├── en.json
│   │   └── ar.json
│   └── favicon.ico
├── src/
│   ├── components/
│   │   ├── ui/              # Basic UI components
│   │   ├── forms/           # Form components
│   │   ├── layout/          # Layout components
│   │   ├── auth/            # Authentication components
│   │   ├── parts/           # Parts-related components
│   │   ├── search/          # Search interface components
│   │   ├── dashboard/       # Dashboard components
│   │   └── common/          # Shared components
│   ├── pages/
│   │   ├── auth/            # Authentication pages
│   │   ├── dashboard/       # Dashboard pages
│   │   ├── parts/           # Parts pages
│   │   ├── profile/         # Profile pages
│   │   └── index.ts         # Page exports
│   ├── hooks/
│   │   ├── useApi.ts        # API hook
│   │   ├── useLocalStorage.ts
│   │   └── useWebSocket.ts  # Real-time hook
│   ├── services/
│   │   ├── api.ts           # API client
│   │   ├── auth.ts          # Authentication service
│   │   └── parts.ts         # Parts service
│   ├── store/
│   │   ├── authStore.ts     # Authentication state
│   │   ├── partsStore.ts    # Parts state
│   │   └── settingsStore.ts # User preferences
│   ├── utils/
│   │   ├── constants.ts     # Application constants
│   │   ├── formatters.ts    # Data formatters
│   │   ├── helpers.ts       # Utility functions
│   │   └── validation.ts    # Form validation
│   ├── types/
│   │   ├── auth.ts          # Authentication types
│   │   ├── parts.ts         # Parts domain types
│   │   ├── api.ts           # API response types
│   │   └── index.ts         # Type exports
│   ├── styles/
│   │   └── globals.css      # Global styles
│   ├── App.tsx              # Main app component
│   ├── main.tsx             # Application entry
│   └── vite-env.d.ts        # Vite type definitions
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
└── .env.example
```

## Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- Git

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd garhub/frontend
```

2. Install dependencies:
```bash
npm install
```

3. Copy environment variables:
```bash
cp .env.example .env
```

4. Update environment variables in `.env`:
```env
VITE_API_BASE_URL=http://localhost:3005
VITE_AUTH_BASE_URL=http://localhost:3001
VITE_INVENTORY_BASE_URL=http://localhost:3003
VITE_SEARCH_BASE_URL=http://localhost:3004
VITE_VEHICLE_BASE_URL=http://localhost:3002
VITE_WS_URL=ws://localhost:3003
```

5. Start development server:
```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm run type-check` - TypeScript type checking
- `npm run test` - Run unit tests
- `npm run test:ui` - Run tests with UI
- `npm run coverage` - Generate test coverage report
- `npm run format` - Format code with Prettier

## Configuration

### Environment Variables

See `.env.example` for all available environment variables:

- **API URLs**: Backend service endpoints
- **WebSocket URL**: Real-time connection endpoint
- **Feature Flags**: Toggle features on/off
- **External Services**: Google Maps, Stripe, etc.
- **Security**: CSP and rate limiting settings

### Build Configuration

The application is configured for optimal performance:

- **Code Splitting**: Automatic route-based splitting
- **Tree Shaking**: Dead code elimination
- **Asset Optimization**: Image compression and WebP support
- **Bundle Analysis**: Integrated bundle analyzer
- **Service Worker**: PWA capabilities

## Architecture

### State Management
- **Zustand stores** for different domains (auth, parts, settings)
- **Persistent state** with localStorage sync
- **React Query** for server state and caching
- **WebSocket integration** for real-time updates

### API Layer
- **Axios client** with interceptors for auth and error handling
- **Type-safe API calls** with TypeScript interfaces
- **Request/response caching** with React Query
- **WebSocket client** for real-time features

### Component Architecture
- **Atomic design** with reusable components
- **Compound components** for complex UI patterns
- **Render props** and **custom hooks** for logic reuse
- **Error boundaries** for graceful error handling

### Performance Optimizations
- **Lazy loading** for routes and components
- **Virtual scrolling** for large lists
- **Image optimization** with WebP and lazy loading
- **Memoization** for expensive computations
- **Debouncing** for search and form inputs

## Features in Detail

### Multi-language Support
- **i18n integration** with react-i18next
- **RTL/LTR support** for Arabic and English
- **Dynamic language switching** without page reload
- **Localized number/date formatting**
- **RTL-aware components** and layouts

### Parts Search & Discovery
- **Advanced search** with multiple filters
- **VIN decoding** for vehicle compatibility
- **Faceted search** with dynamic filters
- **Search suggestions** and autocomplete
- **Parts comparison** with side-by-side view
- **Compatibility checking** with confidence scores

### Authentication & Security
- **JWT authentication** with refresh tokens
- **Two-factor authentication** (TOTP)
- **Role-based access control** (RBAC)
- **Session management** with auto-refresh
- **Password policies** and validation
- **Account verification** and recovery

### Dealer Features
- **Inventory management** with bulk operations
- **Real-time stock updates** via WebSocket
- **Price management** with bulk pricing
- **Analytics dashboard** with charts
- **Order processing** workflow
- **Customer management** system

### User Experience
- **Responsive design** for all screen sizes
- **Dark/light themes** with system preference detection
- **Smooth animations** and page transitions
- **Loading states** with skeleton screens
- **Error handling** with user-friendly messages
- **Offline support** with service worker

## Development Guidelines

### Code Style
- **TypeScript strict mode** for type safety
- **ESLint configuration** for code quality
- **Prettier formatting** for consistency
- **Husky pre-commit hooks** for code standards
- **Conventional commits** for changelog generation

### Testing
- **Unit tests** with Vitest and React Testing Library
- **Component testing** with storybook integration
- **E2E testing** with Playwright
- **Coverage reporting** with threshold enforcement
- **Accessibility testing** with axe-core

### Performance
- **Bundle size monitoring** with webpack-bundle-analyzer
- **Performance budgets** enforced in build
- **Core Web Vitals** tracking
- **Lazy loading** for optimal initial load
- **Image optimization** with next-gen formats

## Deployment

### Production Build
```bash
npm run build
```

### Environment-specific builds
- **Development**: Development servers and hot reload
- **Staging**: Production-like environment for testing
- **Production**: Optimized build with minification

### Docker Support
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "preview"]
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:
- Email: support@garhub.com
- Phone: +966 12 345 6789
- Documentation: [Internal docs](./docs/)
- Issues: [GitHub Issues](https://github.com/garhub/issues)