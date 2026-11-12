/**
 * Central registry of applications for the APPS page
 * 
 * This file serves as a single source of truth for app information
 * displayed on the APPS page. When adding new apps, simply add a new
 * entry to this array with the required properties.
 */

const apps = [
  {
    id: 'roi-calculator',
    title: 'AI Integration ROI Calculator',
    description: 'Calculate the potential return on investment when integrating AI into your business. Analyze uncollected billing recovery and missed call opportunities.',
    image: '/blog-images/infographic-central-texas-data-centers.png', // TODO: Replace with ROI calculator image
    path: '/apps/roi-calculator',
    category: 'tools',
    tags: ['roi', 'calculator', 'ai integration', 'business'],
    featured: true
  },
  {
    id: 'central-texas-data-centers',
    title: 'Central Texas Data Center Dashboard',
    description: 'Explore sourced 2026 data center market figures, a regional project map, and operator updates across Central Texas.',
    image: '/blog-images/infographic-central-texas-data-centers.png',
    path: '/apps/central-texas-data-centers',
    category: 'dashboards',
    tags: ['data centers', 'market analysis', 'texas'],
    featured: true
  },
  // Add more apps here as they are developed
  // Example:
  // {
  //   id: 'ai-sentiment-analyzer',
  //   title: 'AI Sentiment Analyzer',
  //   description: 'Analyze text sentiment using our advanced AI model.',
  //   image: '/img/sentiment-analyzer.png',
  //   path: '/apps/ai-sentiment-analyzer',
  //   category: 'tools',
  //   tags: ['ai', 'nlp', 'text analysis'],
  //   featured: false
  // },
];

/**
 * Get all apps
 * @returns {Array} Array of all app objects
 */
export function getAllApps() {
  return apps;
}

/**
 * Get app by ID
 * @param {string} id - The ID of the app to retrieve
 * @returns {Object|null} The app object or null if not found
 */
export function getAppById(id) {
  return apps.find(app => app.id === id) || null;
}

/**
 * Get apps by category
 * @param {string} category - The category to filter by
 * @returns {Array} Array of app objects in the specified category
 */
export function getAppsByCategory(category) {
  return apps.filter(app => app.category === category);
}

/**
 * Get featured apps
 * @returns {Array} Array of featured app objects
 */
export function getFeaturedApps() {
  return apps.filter(app => app.featured);
}

/**
 * Get apps by tag
 * @param {string} tag - The tag to filter by
 * @returns {Array} Array of app objects with the specified tag
 */
export function getAppsByTag(tag) {
  return apps.filter(app => app.tags && app.tags.includes(tag));
}
