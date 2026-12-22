export const demoQuestions = [
  {
    topic: "Foundations",
    text: "Which task is an example of supervised learning?",
    options: [
      "Predicting a labeled house price",
      "Grouping unlabeled documents",
      "Compressing a file",
      "Sorting numbers",
    ],
    correctIndex: 0,
  },
  {
    topic: "Foundations",
    text: "What is the target in a supervised learning dataset?",
    options: [
      "The outcome the model learns to predict",
      "The number of CPU cores",
      "The file format",
      "The training duration",
    ],
    correctIndex: 0,
  },
  {
    topic: "Evaluation",
    text: "Why keep a test set separate from training?",
    options: [
      "To estimate performance on unseen examples",
      "To increase the training labels",
      "To guarantee perfect predictions",
      "To replace all validation",
    ],
    correctIndex: 0,
  },
  {
    topic: "Evaluation",
    text: "A model performs well on training data but poorly on new data. What is this called?",
    options: [
      "Overfitting",
      "Under-sampling",
      "Perfect calibration",
      "Data compression",
    ],
    correctIndex: 0,
  },
  {
    topic: "Evaluation",
    text: "Which metric measures the fraction of positive predictions that are correct?",
    options: ["Precision", "Recall", "Training time", "Sample count"],
    correctIndex: 0,
  },
  {
    topic: "Data preparation",
    text: "Which preprocessing practice avoids leaking test information?",
    options: [
      "Fit scaling on training data only",
      "Fit scaling using all test labels",
      "Choose features using test outcomes",
      "Duplicate test rows into training",
    ],
    correctIndex: 0,
  },
  {
    topic: "Foundations",
    text: "Which task typically uses a regression model?",
    options: [
      "Predicting a continuous temperature",
      "Assigning a spam label",
      "Grouping customers without labels",
      "Detecting a file extension",
    ],
    correctIndex: 0,
  },
  {
    topic: "Data preparation",
    text: "What is one purpose of a validation set?",
    options: [
      "Selecting model settings before final testing",
      "Guaranteeing the model is fair",
      "Replacing training data",
      "Publishing private labels",
    ],
    correctIndex: 0,
  },
  {
    topic: "Evaluation",
    text: "Why can accuracy be misleading with a rare positive class?",
    options: [
      "Predicting the majority class can yield high accuracy",
      "Accuracy always exceeds 100%",
      "Minority examples have no labels",
      "Accuracy requires images",
    ],
    correctIndex: 0,
  },
  {
    topic: "Data preparation",
    text: "Which is a sensible first step when investigating missing values?",
    options: [
      "Inspect their frequency and possible causes",
      "Replace all missing entries with the largest value",
      "Delete the test set",
      "Assume missingness is always random",
    ],
    correctIndex: 0,
  },
];

export type SeedQuestion = {
  topic: string;
  text: string;
  options: string[];
  correctIndex: number;
};

export const frontendQuestions: SeedQuestion[] = [
  {
    topic: "Semantics & Accessibility",
    text: "Which HTML element should trigger an in-page dialog action rather than navigate to a new URL?",
    options: [
      "An anchor tag without an href attribute",
      "A native <button type=\"button\"> element",
      "A <div> with a click listener only",
      "A <span> inside a <label>",
    ],
    correctIndex: 1,
  },
  {
    topic: "Semantics & Accessibility",
    text: "What does associating a <label htmlFor=\"email\"> with an <input id=\"email\"> improve?",
    options: [
      "Server-side SQL query caching",
      "CSS Grid column wrapping",
      "Screen reader announcement and click target area",
      "Automatic TLS certificate renewal",
    ],
    correctIndex: 2,
  },
  {
    topic: "CSS & Layout",
    text: "Which CSS property prevents a flex or grid child from overflowing its container horizontally due to long unbreakable content?",
    options: [
      "min-width: 0 on the flex or grid item",
      "z-index: 999 on the parent",
      "position: fixed on the child",
      "float: left on sibling elements",
    ],
    correctIndex: 0,
  },
  {
    topic: "CSS & Layout",
    text: "When should you prefer CSS Grid over Flexbox for a layout section?",
    options: [
      "When aligning items strictly along one single row",
      "When hiding elements from assistive technology",
      "When coordinating both rows and columns in a two-dimensional track structure",
      "When replacing semantic heading levels",
    ],
    correctIndex: 2,
  },
  {
    topic: "JavaScript & TypeScript",
    text: "Why is TypeScript's `unknown` type safer than `any` when parsing external API payloads?",
    options: [
      "It automatically validates JSON against a database schema at runtime",
      "It forces type narrowing before properties or methods are accessed",
      "It strips all type checks from the compiler",
      "It converts strings into numbers during serialization",
    ],
    correctIndex: 1,
  },
  {
    topic: "JavaScript & TypeScript",
    text: "What happens if an async function awaits a Promise inside `Promise.all([...])` and one promise rejects?",
    options: [
      "The remaining promises are paused before they start",
      "Promise.all silently ignores the failure and returns partial data",
      "Promise.all rejects immediately with the first rejection reason",
      "The browser restarts the JavaScript event loop",
    ],
    correctIndex: 2,
  },
  {
    topic: "React Architecture",
    text: "Why should list items rendered in React use a stable unique ID as `key` rather than the array index when items can be reordered or removed?",
    options: [
      "Array indexes are invalid syntax in JSX",
      "Stable keys preserve component state and avoid mismatched DOM updates",
      "Unique keys disable browser repainting entirely",
      "Array indexes prevent CSS classes from applying",
    ],
    correctIndex: 1,
  },
  {
    topic: "React Architecture",
    text: "In Next.js App Router, what is a primary advantage of keeping data fetching in Server Components?",
    options: [
      "Client bundles avoid shipping server-only database clients and secrets",
      "Server Components can read local browser `window.innerWidth` directly",
      "Client state hooks like `useState` run faster on the database server",
      "It removes the need for server-side authorization checks",
    ],
    correctIndex: 0,
  },
  {
    topic: "Web Performance & Security",
    text: "Which practice mitigates Cross-Site Scripting (XSS) when rendering user-supplied text in React?",
    options: [
      "Passing raw user HTML into `dangerouslySetInnerHTML`",
      "Storing database passwords in `localStorage`",
      "Relying on React's default text escaping and sanitizing any required rich HTML",
      "Disabling Content-Security-Policy headers",
    ],
    correctIndex: 2,
  },
  {
    topic: "Web Performance & Security",
    text: "What does Cumulative Layout Shift (CLS) measure in Core Web Vitals?",
    options: [
      "Time until the first TLS handshake completes",
      "Unexpected visual movement of page elements while loading",
      "Total JavaScript heap memory after garbage collection",
      "Number of SQL queries executed per request",
    ],
    correctIndex: 1,
  },
];

export const backendQuestions: SeedQuestion[] = [
  {
    topic: "HTTP & API Design",
    text: "Which HTTP status code is most appropriate when an authenticated user lacks permission to access another organization's resource?",
    options: ["200 OK", "301 Moved Permanently", "403 Forbidden (or 404 to hide existence)", "502 Bad Gateway"],
    correctIndex: 2,
  },
  {
    topic: "HTTP & API Design",
    text: "What makes a `PUT` or `DELETE` endpoint idempotent?",
    options: [
      "Repeating the exact same request leaves the server resource in the same state",
      "The endpoint never requires authentication",
      "Every retry creates a brand-new duplicate record",
      "The response body is always empty",
    ],
    correctIndex: 0,
  },
  {
    topic: "Databases & Transactions",
    text: "Why use `SELECT ... FOR UPDATE` inside a database transaction for concurrent submission handling?",
    options: [
      "To bypass all foreign key checks",
      "To serialize concurrent transactions modifying the same row and prevent race conditions",
      "To automatically replicate tables across regions",
      "To convert a relational table into a document store",
    ],
    correctIndex: 1,
  },
  {
    topic: "Databases & Transactions",
    text: "What is the N+1 query problem in an ORM-backed API endpoint?",
    options: [
      "Running one query for a parent list and then one additional query per returned item",
      "Using more than one database migration file",
      "Indexing both primary and foreign key columns",
      "Returning HTTP 201 instead of 200 on creation",
    ],
    correctIndex: 0,
  },
  {
    topic: "Databases & Transactions",
    text: "Why should a production API enforce uniqueness constraints in PostgreSQL in addition to application-level checks?",
    options: [
      "Application checks alone can race under simultaneous requests",
      "PostgreSQL constraints compress JSON columns automatically",
      "Application code cannot read boolean values",
      "Constraints eliminate the need for backups",
    ],
    correctIndex: 0,
  },
  {
    topic: "Auth & Security",
    text: "Where should role, ownership, and organization membership checks be enforced?",
    options: [
      "Only by hiding navigation links in the browser UI",
      "In a client-editable cookie without signature verification",
      "On the server in application services or endpoints against authoritative state",
      "In CSS media queries",
    ],
    correctIndex: 2,
  },
  {
    topic: "Auth & Security",
    text: "Why should passwords or API tokens never be logged in structured application logs?",
    options: [
      "Logs cannot store strings longer than 16 characters",
      "Log aggregation systems expose secrets to broader operators and increase breach impact",
      "Logging slows down PostgreSQL vacuuming",
      "HTTP headers prohibit alphanumeric characters",
    ],
    correctIndex: 1,
  },
  {
    topic: "Caching & Queues",
    text: "When is it unsafe to cache a response in a shared CDN or Redis key without user/tenant scoping?",
    options: [
      "When serving static marketing CSS files",
      "When the response contains user-specific or tenant-restricted data",
      "When the payload is smaller than 1 KB",
      "When returning public documentation",
    ],
    correctIndex: 1,
  },
  {
    topic: "Caching & Queues",
    text: "Why offload slow tasks like sending notification emails to a background job queue?",
    options: [
      "To avoid blocking HTTP request latency and allow safe retries on transient failures",
      "To skip validating user input",
      "To avoid using HTTPS for outbound requests",
      "To delete audit logs faster",
    ],
    correctIndex: 0,
  },
  {
    topic: "Observability",
    text: "What is the primary benefit of propagating a correlation or request ID across service logs?",
    options: [
      "It encrypts database backups automatically",
      "It links all log lines and errors belonging to a single user request",
      "It replaces unit tests in CI pipelines",
      "It increases TCP packet size",
    ],
    correctIndex: 1,
  },
];

export const javaQuestions: SeedQuestion[] = [
  {
    topic: "Core Java & JVM",
    text: "Why is `String` immutable in Java?",
    options: [
      "To enable safe sharing, string-pool caching, and predictable hash codes",
      "Because Java has no heap memory",
      "To prevent `String` from implementing `Comparable`",
      "So garbage collection skips `String` objects completely",
    ],
    correctIndex: 0,
  },
  {
    topic: "Core Java & JVM",
    text: "What must always be true when two Java objects are equal according to `equals()`?",
    options: [
      "They must occupy the exact same memory address (`==`)",
      "They must return the same integer from `hashCode()`",
      "Their class must be marked `final`",
      "They must implement `Serializable`",
    ],
    correctIndex: 1,
  },
  {
    topic: "OOP & Generics",
    text: "What problem do Java Generics primarily solve at compile time?",
    options: [
      "Automatic SQL injection sanitization",
      "Type safety for collections and reusable APIs without manual unsafe casts",
      "Eliminating JVM startup time",
      "Replacing interfaces with multiple class inheritance",
    ],
    correctIndex: 1,
  },
  {
    topic: "OOP & Generics",
    text: "When should you prefer composition over inheritance in Java class design?",
    options: [
      "When you want to reuse behavior flexibly without coupling tightly to a superclass's internals",
      "Only when writing `main` methods",
      "Whenever a class has fewer than three fields",
      "When you want to disable polymorphism",
    ],
    correctIndex: 0,
  },
  {
    topic: "Collections & Streams",
    text: "What is the average time complexity of `HashMap.get(key)` with a well-distributed hash function?",
    options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
    correctIndex: 2,
  },
  {
    topic: "Collections & Streams",
    text: "Which statement accurately describes Java Streams (`java.util.stream`)?",
    options: [
      "Intermediate operations like `filter` and `map` are lazy until a terminal operation runs",
      "A Stream modifies the underlying `List` in place by default",
      "Streams can be reused indefinitely after `collect()` is called",
      "Streams execute every pipeline on a separate remote server",
    ],
    correctIndex: 0,
  },
  {
    topic: "Concurrency",
    text: "Why is `ConcurrentHashMap` generally preferred over `Collections.synchronizedMap` under high read/write concurrency?",
    options: [
      "It locks only fine-grained segments/buckets and allows concurrent reads without a single global lock",
      "It disables memory visibility guarantees",
      "It stores all entries on disk instead of RAM",
      "It automatically retries failed HTTP calls",
    ],
    correctIndex: 0,
  },
  {
    topic: "Concurrency",
    text: "What does the `volatile` keyword guarantee for a field in Java?",
    options: [
      "Atomic increment operations like `count++` across threads",
      "Reads and writes are visible across threads directly from main memory without stale CPU caching",
      "Automatic deadlock detection at runtime",
      "Mutual exclusion equivalent to a `ReentrantLock`",
    ],
    correctIndex: 1,
  },
  {
    topic: "Spring & Persistence",
    text: "In Spring Boot, why is constructor injection preferred over field `@Autowired` injection?",
    options: [
      "It disables dependency injection during tests",
      "It makes required dependencies explicit, supports immutability (`final`), and simplifies unit testing",
      "It automatically generates REST documentation",
      "It avoids creating database tables",
    ],
    correctIndex: 1,
  },
  {
    topic: "Spring & Persistence",
    text: "What happens when a Spring `@Transactional` method throws an unchecked `RuntimeException` by default?",
    options: [
      "The transaction commits partial writes",
      "The transaction rolls back",
      "Spring restarts the embedded Tomcat server",
      "Database indexes are dropped",
    ],
    correctIndex: 1,
  },
];

export const dsaQuestions: SeedQuestion[] = [
  {
    topic: "Complexity Analysis",
    text: "What is the worst-case time complexity of binary search on a sorted array of `n` elements?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    correctIndex: 1,
  },
  {
    topic: "Complexity Analysis",
    text: "If an algorithm uses a hash set to track seen elements across a single pass of `n` items, what is its typical time and auxiliary space complexity?",
    options: [
      "O(n) time and O(n) space",
      "O(n^2) time and O(1) space",
      "O(log n) time and O(n^2) space",
      "O(1) time and O(1) space",
    ],
    correctIndex: 0,
  },
  {
    topic: "Arrays & Hashing",
    text: "Which technique efficiently finds a pair summing to a target in an already sorted array using O(1) extra space?",
    options: [
      "Nested loops checking all pairs in O(n^2)",
      "Two pointers starting at the left and right ends moving inward",
      "Building an adjacency matrix",
      "Running depth-first search",
    ],
    correctIndex: 1,
  },
  {
    topic: "Arrays & Hashing",
    text: "What is the main advantage of a sliding window over recomputing subarray sums from scratch?",
    options: [
      "It sorts the array in O(1)",
      "It updates the window state incrementally in O(1) per step for O(n) total time",
      "It guarantees negative numbers become positive",
      "It eliminates edge cases with empty inputs",
    ],
    correctIndex: 1,
  },
  {
    topic: "Stacks & Queues",
    text: "Which data structure naturally validates matching parentheses and brackets in a single left-to-right pass?",
    options: ["Stack (LIFO)", "Min-heap", "Trie", "Disjoint set union"],
    correctIndex: 0,
  },
  {
    topic: "Trees & Graphs",
    text: "Which graph traversal guarantees finding the shortest path (minimum number of edges) in an unweighted graph?",
    options: [
      "Depth-First Search (DFS)",
      "Breadth-First Search (BFS)",
      "Pre-order tree traversal",
      "Topological sort on a cyclic graph",
    ],
    correctIndex: 1,
  },
  {
    topic: "Trees & Graphs",
    text: "In a valid Binary Search Tree (BST), which traversal visits node values in sorted ascending order?",
    options: ["Pre-order", "In-order", "Post-order", "Level-order"],
    correctIndex: 1,
  },
  {
    topic: "Trees & Graphs",
    text: "Which data structure supports finding the minimum element in O(1) and inserting/removing in O(log n)?",
    options: ["Singly linked list", "Binary min-heap (priority queue)", "Hash map", "Adjacency list"],
    correctIndex: 1,
  },
  {
    topic: "Dynamic Programming",
    text: "When does Dynamic Programming apply effectively to a problem?",
    options: [
      "When the problem has overlapping subproblems and optimal substructure",
      "Only when the input graph has negative cycles",
      "When every subproblem is completely independent with no reuse",
      "Only on unsorted strings of length 1",
    ],
    correctIndex: 0,
  },
  {
    topic: "Sorting",
    text: "Why is Merge Sort guaranteed O(n log n) worst-case time complexity unlike basic Quicksort with poor pivots?",
    options: [
      "Merge Sort always splits the array in half and merges in linear time",
      "Merge Sort uses a hash table internally",
      "Merge Sort runs in O(1) space on linked arrays without recursion",
      "Merge Sort skips comparing equal elements",
    ],
    correctIndex: 0,
  },
];

export const aiQuestions: SeedQuestion[] = [
  {
    topic: "AI Fundamentals",
    text: "How does informed search (such as A*) improve upon uninformed breadth-first search?",
    options: [
      "It uses a heuristic estimate of remaining cost to prioritize promising paths",
      "It ignores edge weights completely",
      "It deletes visited nodes from memory before checking goals",
      "It requires labeled training images",
    ],
    correctIndex: 0,
  },
  {
    topic: "AI Fundamentals",
    text: "What makes a heuristic `admissible` in A* search?",
    options: [
      "It always overestimates the cost to the goal",
      "It never overestimates the true minimum cost to reach the goal",
      "It returns zero only at the start node",
      "It doubles every depth level",
    ],
    correctIndex: 1,
  },
  {
    topic: "LLM & Prompt Systems",
    text: "What is the primary goal of Retrieval-Augmented Generation (RAG)?",
    options: [
      "To ground model responses in relevant retrieved documents at query time",
      "To retrain all model weights on every HTTP request",
      "To replace authentication tokens",
      "To compress PNG images into text",
    ],
    correctIndex: 0,
  },
  {
    topic: "LLM & Prompt Systems",
    text: "Why should structured outputs from an LLM be validated against a strict schema (e.g., Zod) before use?",
    options: [
      "Model outputs are probabilistic and may occasionally violate expected fields or types",
      "JSON parsers cannot read UTF-8 strings",
      "Schema validation automatically lowers token latency to zero",
      "Databases accept only XML",
    ],
    correctIndex: 0,
  },
  {
    topic: "Evaluation & Safety",
    text: "What is a hallucination in generative AI systems?",
    options: [
      "A confident-sounding output that is factually unsupported or fabricated",
      "A syntax error in Python indentation",
      "A deliberate HTTP 429 rate-limit response",
      "A lossless compression step",
    ],
    correctIndex: 0,
  },
  {
    topic: "Evaluation & Safety",
    text: "Why keep human-in-the-loop review for high-stakes hiring or medical decisions assisted by AI?",
    options: [
      "AI outputs can carry bias, errors, or missing context and require accountable human judgment",
      "Humans can execute floating-point matrix multiplications faster",
      "AI systems cannot output text",
      "To prevent caching static web assets",
    ],
    correctIndex: 0,
  },
  {
    topic: "LLM & Prompt Systems",
    text: "What does increasing the `temperature` parameter in text generation typically do?",
    options: [
      "Makes token sampling more random and diverse",
      "Forces strictly deterministic greedy decoding",
      "Increases the GPU physical clock speed",
      "Shrinks the context window to 10 tokens",
    ],
    correctIndex: 0,
  },
  {
    topic: "AI Fundamentals",
    text: "What is prompt injection in an AI-enabled application?",
    options: [
      "Untrusted input crafted to override system instructions or exfiltrate protected context",
      "Adding unit tests for prompt templates",
      "Reducing prompt length by removing whitespace",
      "Compiling TypeScript into JavaScript",
    ],
    correctIndex: 0,
  },
  {
    topic: "Evaluation & Safety",
    text: "Why evaluate an AI workflow on a curated test dataset before changing prompts or models?",
    options: [
      "To measure regressions and accuracy objectively rather than relying on anecdotal examples",
      "To bypass API timeouts in production",
      "To eliminate the need for logging",
      "To guarantee 100% accuracy on future unseen inputs",
    ],
    correctIndex: 0,
  },
  {
    topic: "Responsible AI",
    text: "Why exclude protected demographic traits and unvalidated emotion inferences from candidate scoring?",
    options: [
      "They introduce unfair bias and lack job-relevant predictive validity",
      "PostgreSQL cannot store strings in UTF-8",
      "They increase CSS bundle size",
      "They prevent HTTPS connections",
    ],
    correctIndex: 0,
  },
];

export const devopsQuestions: SeedQuestion[] = [
  {
    topic: "Containers & Linux",
    text: "Why use multi-stage Docker builds for production Node.js or Java images?",
    options: [
      "To keep build tools out of the final runtime image, reducing size and attack surface",
      "To run multiple PostgreSQL clusters in one container",
      "To disable environment variables at runtime",
      "To skip dependency installation",
    ],
    correctIndex: 0,
  },
  {
    topic: "Containers & Linux",
    text: "Why should containers avoid running application processes as `root` when possible?",
    options: [
      "Least-privilege execution reduces impact if the application process is compromised",
      "Non-root processes bypass network firewalls",
      "Linux kernels forbid non-root TCP sockets on port 3000",
      "Running as root disables stdout logging",
    ],
    correctIndex: 0,
  },
  {
    topic: "CI/CD & Releases",
    text: "Why run database migrations as an explicit release step rather than inside every web worker startup?",
    options: [
      "To avoid concurrent instances racing to alter schema and failing mid-rollout",
      "Because SQL migrations cannot run over TCP",
      "To allow editing applied migrations retroactively",
      "To skip database backups",
    ],
    correctIndex: 0,
  },
  {
    topic: "CI/CD & Releases",
    text: "What is the purpose of committing a package lockfile (`pnpm-lock.yaml`)?",
    options: [
      "To ensure reproducible dependency versions across local machines and CI builds",
      "To store production database passwords",
      "To disable TypeScript checking",
      "To bypass TLS verification",
    ],
    correctIndex: 0,
  },
  {
    topic: "Cloud & Networking",
    text: "Why place application databases in private subnets without public internet exposure?",
    options: [
      "To restrict direct network access exclusively to authorized application servers",
      "Because PostgreSQL does not support authentication",
      "To make DNS lookups slower",
      "To allow anonymous read access",
    ],
    correctIndex: 0,
  },
  {
    topic: "Cloud & Networking",
    text: "What does a readiness health check (`/ready` or DB check) tell an orchestrator?",
    options: [
      "Whether the instance is ready to receive live user traffic",
      "How many lines of code are in the repository",
      "Whether the developer's local laptop is asleep",
      "Which CSS theme the user selected",
    ],
    correctIndex: 0,
  },
  {
    topic: "Observability",
    text: "Which metric best reflects tail latency experienced by the slowest 5% of users?",
    options: ["p95 latency", "Average (mean) CPU idle time", "Minimum response time", "Disk total capacity"],
    correctIndex: 0,
  },
  {
    topic: "Observability",
    text: "What is the primary purpose of a blameless post-incident review?",
    options: [
      "Identify systemic root causes and concrete safeguards to prevent recurrence",
      "Assign individual blame to the on-call engineer",
      "Delete monitoring alerts",
      "Skip writing regression tests",
    ],
    correctIndex: 0,
  },
  {
    topic: "CI/CD & Releases",
    text: "What is a blue-green or rolling deployment designed to minimize?",
    options: [
      "Service downtime and blast radius during releases",
      "Unit test coverage",
      "Database indexing",
      "Type checking",
    ],
    correctIndex: 0,
  },
  {
    topic: "Containers & Linux",
    text: "How should runtime secrets (such as `AUTH_SECRET` or database credentials) be supplied to containers?",
    options: [
      "Via secure secret managers or runtime environment injection, never committed to Git",
      "Committed in `.env` inside the public repository",
      "Hardcoded in client-side React components",
      "Passed as URL query parameters",
    ],
    correctIndex: 0,
  },
];
