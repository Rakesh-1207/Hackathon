import mysql from 'mysql2/promise';

const seedData = [
  [
    'React Search Console',
    'A reusable search dashboard for product teams and support workflows.',
    'Productivity',
    'react,search,ui,dashboard',
    92,
  ],
  [
    'Express Query API',
    'Node.js endpoint that returns live catalog data with parameterized queries.',
    'Backend',
    'express,node,api,mysql',
    88,
  ],
  [
    'MySQL Analytics Pack',
    'Database-ready reporting utilities for filtering, aggregations, and drilldowns.',
    'Data',
    'mysql,sql,reports,analytics',
    86,
  ],
  [
    'Debounce Pattern Guide',
    'A concise reference for reducing request noise while typing search terms.',
    'Engineering',
    'debounce,performance,frontend,react',
    84,
  ],
  [
    'Design System Tokens',
    'Foundational colors, spacing, and motion tokens for consistent product UI.',
    'Design',
    'design,system,tokens,ui',
    81,
  ],
  [
    'API Monitoring Toolkit',
    'Alert-friendly search and endpoint monitoring for small production services.',
    'Operations',
    'monitoring,api,alerts,ops',
    79,
  ],
  [
    'Search Experience Notes',
    'Accessibility and responsiveness guidelines for polished data lookup interfaces.',
    'UX',
    'accessibility,responsive,search,ux',
    77,
  ],
  [
    'Customer Match List',
    'A curated set of customer-facing records used to validate matching behavior.',
    'CRM',
    'customer,crm,matches,lookup',
    75,
  ],
  [
    'Internal Docs Index',
    'A searchable index of team documentation, runbooks, and product notes.',
    'Knowledge Base',
    'docs,knowledge,search,index',
    72,
  ],
  [
    'Service Rollout Plan',
    'Deployment checklist that tracks staging, production, and rollback checkpoints.',
    'Planning',
    'release,plan,deploy,rollback',
    70,
  ],
  [
    'Retail Product Finder',
    'A storefront lookup view for matching product names and categories instantly.',
    'Commerce',
    'retail,products,commerce,search',
    68,
  ],
  [
    'Team Directory Search',
    'Find people and internal teams with a low-latency search interface.',
    'People Ops',
    'directory,team,people,lookup',
    65,
  ],
];

let pool;
let databaseMode = 'mysql';

function buildSearchResults(query) {
  const normalizedQuery = query.trim().toLowerCase();
  const scoreFor = (item) => {
    const name = item[0].toLowerCase();
    const description = item[1].toLowerCase();
    const category = item[2].toLowerCase();
    const tags = item[3].toLowerCase();

    if (name === normalizedQuery) {
      return 4;
    }

    if (name.includes(normalizedQuery)) {
      return 3;
    }

    if (category.includes(normalizedQuery)) {
      return 2;
    }

    if (description.includes(normalizedQuery) || tags.includes(normalizedQuery)) {
      return 1;
    }

    return 0;
  };

  return seedData
    .map((item, index) => ({
      id: index + 1,
      name: item[0],
      description: item[1],
      category: item[2],
      tags: item[3],
      popularity: item[4],
      relevance_score: scoreFor(item),
    }))
    .filter((item) => item.relevance_score > 0)
    .sort((left, right) => {
      if (right.relevance_score !== left.relevance_score) {
        return right.relevance_score - left.relevance_score;
      }

      if (right.popularity !== left.popularity) {
        return right.popularity - left.popularity;
      }

      return left.name.localeCompare(right.name);
    })
    .slice(0, 24)
    .map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      category: item.category,
      tags: item.tags,
      popularity: item.popularity,
      relevanceLabel:
        item.relevance_score >= 4
          ? 'Exact'
          : item.relevance_score === 3
            ? 'Strong'
            : item.relevance_score === 2
              ? 'Related'
              : 'Match',
    }));
}

export async function getPool() {
  if (pool) {
    return pool;
  }

  const {
    MYSQL_HOST = '127.0.0.1',
    MYSQL_PORT = '3307',
    MYSQL_USER = 'root',
    MYSQL_PASSWORD = '',
    MYSQL_DATABASE = 'smart_search',
  } = process.env;

  try {
    const connectionConfig = {
      host: MYSQL_HOST,
      port: Number(MYSQL_PORT),
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: false,
    };

    const adminPool = mysql.createPool(connectionConfig);
    await adminPool.query(
      `CREATE DATABASE IF NOT EXISTS \`${MYSQL_DATABASE.replace(/`/g, '``')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
    );
    await adminPool.end();

    pool = mysql.createPool({
      ...connectionConfig,
      database: MYSQL_DATABASE,
    });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS search_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(180) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(100) NOT NULL,
        tags VARCHAR(255) NOT NULL,
        popularity INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_search_name (name),
        INDEX idx_search_category (category)
      )
    `);

    const [rows] = await pool.query('SELECT COUNT(*) AS count FROM search_items');
    if (rows[0].count === 0) {
      for (const item of seedData) {
        await pool.query(
          'INSERT INTO search_items (name, description, category, tags, popularity) VALUES (?, ?, ?, ?, ?)',
          item,
        );
      }
    }

    databaseMode = 'mysql';
  } catch (error) {
    databaseMode = 'fallback';
    pool = null;
    console.warn('MySQL unavailable, using local fallback search data:', error.message);
  }

  return pool;
}

export function getDatabaseMode() {
  return databaseMode;
}

export async function searchItems(query) {
  const activePool = await getPool();
  const searchTerm = `%${query}%`;

  if (!activePool) {
    return buildSearchResults(query);
  }

  try {
    const [results] = await activePool.query(
      `
        SELECT
          id,
          name,
          description,
          category,
          tags,
          popularity,
          CASE
            WHEN LOWER(name) = LOWER(?) THEN 4
            WHEN name LIKE ? THEN 3
            WHEN category LIKE ? THEN 2
            ELSE 1
          END AS relevance_score
        FROM search_items
        WHERE
          name LIKE ?
          OR description LIKE ?
          OR category LIKE ?
          OR tags LIKE ?
        ORDER BY relevance_score DESC, popularity DESC, name ASC
        LIMIT 24
      `,
      [query, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm],
    );

    return results.map((item) => ({
      ...item,
      relevanceLabel:
        item.relevance_score >= 4
          ? 'Exact'
          : item.relevance_score === 3
            ? 'Strong'
            : item.relevance_score === 2
              ? 'Related'
              : 'Match',
    }));
  } catch (error) {
    databaseMode = 'fallback';
    console.warn('Search query failed, using fallback data instead:', error.message);
    return buildSearchResults(query);
  }
}