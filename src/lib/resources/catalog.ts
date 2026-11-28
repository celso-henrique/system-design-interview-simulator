import type { Resource, ResourceType } from "./types";

const entries: [string, string, string, ResourceType, string[]][] = [
  ["sd-primer", "The System Design Primer", "https://github.com/donnemartin/system-design-primer", "repo", ["general"]],
  ["ddia", "Designing Data-Intensive Applications (Kleppmann)", "https://dataintensive.net/", "book", ["general", "storage", "consistency"]],
  ["alex-xu-sdi", "System Design Interview Vol. 1 & 2 (Alex Xu)", "https://bytebytego.com/courses/system-design-interview", "book", ["general"]],
  ["hi-intro", "Hello Interview: System Design in a Hurry", "https://www.hellointerview.com/learn/system-design/in-a-hurry/introduction", "course", ["general"]],
  ["hi-delivery", "Hello Interview: Interview delivery framework", "https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery", "article", ["general", "communication"]],
  ["latency-numbers", "Latency numbers every programmer should know", "https://gist.github.com/jboner/2841832", "article", ["general", "estimation"]],
  ["hi-numbers", "Numbers to know", "https://www.hellointerview.com/learn/system-design/core-concepts/numbers-to-know", "article", ["general", "estimation"]],
  ["hi-caching", "Caching", "https://www.hellointerview.com/learn/system-design/core-concepts/caching", "article", ["caching"]],
  ["hi-sharding", "Sharding", "https://www.hellointerview.com/learn/system-design/core-concepts/sharding", "article", ["storage", "scaling"]],
  ["hi-consistent-hashing", "Consistent hashing", "https://www.hellointerview.com/learn/system-design/core-concepts/consistent-hashing", "article", ["scaling"]],
  ["hi-cap", "CAP theorem", "https://www.hellointerview.com/learn/system-design/core-concepts/cap-theorem", "article", ["consistency"]],
  ["hi-db-indexing", "Database indexing", "https://www.hellointerview.com/learn/system-design/core-concepts/db-indexing", "article", ["storage"]],
  ["hi-networking", "Networking essentials", "https://www.hellointerview.com/learn/system-design/core-concepts/networking-essentials", "article", ["networking"]],
  ["hi-realtime", "Pattern: Real-time updates", "https://www.hellointerview.com/learn/system-design/patterns/realtime-updates", "article", ["realtime"]],
  ["hi-contention", "Pattern: Dealing with contention", "https://www.hellointerview.com/learn/system-design/patterns/dealing-with-contention", "article", ["consistency", "booking"]],
  ["hi-scaling-reads", "Pattern: Scaling reads", "https://www.hellointerview.com/learn/system-design/patterns/scaling-reads", "article", ["scaling", "caching"]],
  ["hi-scaling-writes", "Pattern: Scaling writes", "https://www.hellointerview.com/learn/system-design/patterns/scaling-writes", "article", ["scaling", "storage"]],
  ["hi-large-blobs", "Pattern: Handling large blobs", "https://www.hellointerview.com/learn/system-design/patterns/large-blobs", "article", ["storage", "media"]],
  ["hi-long-tasks", "Pattern: Long-running tasks", "https://www.hellointerview.com/learn/system-design/patterns/long-running-tasks", "article", ["async"]],
  ["dynamo-paper", "Dynamo: Amazon's Highly Available Key-value Store", "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf", "paper", ["storage", "consistency"]],
  ["bigtable-paper", "Bigtable", "https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/", "paper", ["storage"]],
  ["fb-memcache", "Scaling Memcache at Facebook", "https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf", "paper", ["caching"]],
  ["fb-tao", "TAO: The power of the graph", "https://engineering.fb.com/2013/06/25/core-infra/tao-the-power-of-the-graph/", "article", ["storage", "social"]],
  ["kafka-design", "Apache Kafka design docs", "https://kafka.apache.org/documentation/#design", "article", ["messaging", "async"]],
  ["discord-messages", "How Discord stores trillions of messages", "https://discord.com/blog/how-discord-stores-trillions-of-messages", "article", ["storage", "messaging"]],
  ["stripe-idempotency", "Designing robust APIs with idempotency (Stripe)", "https://stripe.com/blog/idempotency", "article", ["payments", "api"]],
  ["stripe-rate-limiters", "Scaling your API with rate limiters (Stripe)", "https://stripe.com/blog/rate-limiters", "article", ["rate-limiting"]],
  ["figma-multiplayer", "How Figma's multiplayer technology works", "https://www.figma.com/blog/how-figmas-multiplayer-technology-works/", "article", ["realtime", "collaboration"]],
  ["crdt-hard-parts", "CRDTs: The Hard Parts (Kleppmann)", "https://martin.kleppmann.com/2020/07/06/crdt-hard-parts-hydra.html", "article", ["collaboration"]],
  ["dropbox-sync", "Streaming file synchronization (Dropbox)", "https://dropbox.tech/infrastructure/streaming-file-synchronization", "article", ["storage", "sync"]],
  ["sre-book", "Google SRE book", "https://sre.google/sre-book/table-of-contents/", "book", ["reliability", "monitoring"]],
  ["aws-builders", "Amazon Builders' Library", "https://aws.amazon.com/builders-library/", "article", ["reliability", "general"]],
  ["high-scalability", "High Scalability", "https://highscalability.com/", "article", ["general"]],
];

const breakdowns: [string, string, string][] = [
  ["bitly", "URL Shortener (bit.ly)", "web-and-storage"], ["ticketmaster", "Ticket Booking (Ticketmaster)", "booking-and-fintech"],
  ["uber", "Ride Sharing (Uber)", "geo-and-marketplace"], ["whatsapp", "Chat System (WhatsApp)", "messaging-and-realtime"],
  ["dropbox", "File Storage & Sync (Dropbox)", "web-and-storage"], ["fb-news-feed", "News Feed (Facebook)", "social-and-feeds"],
  ["youtube", "Video Streaming (YouTube)", "media-and-streaming"], ["google-docs", "Collaborative Editor (Google Docs)", "messaging-and-realtime"],
  ["yelp", "Proximity Service (Yelp)", "geo-and-marketplace"], ["leetcode", "Online Judge (LeetCode)", "web-and-storage"],
  ["ad-click-aggregator", "Ad Click Aggregator", "data-and-analytics"], ["top-k", "Top-K Trending / Heavy Hitters", "data-and-analytics"],
  ["web-crawler", "Web Crawler", "data-and-analytics"], ["distributed-rate-limiter", "Distributed Rate Limiter", "infrastructure"],
  ["distributed-cache", "Distributed Cache", "infrastructure"], ["tinder", "Dating App (Tinder)", "geo-and-marketplace"],
  ["instagram", "Instagram", "social-and-feeds"], ["online-auction", "Online Auction (eBay)", "booking-and-fintech"],
  ["job-scheduler", "Distributed Job Scheduler", "infrastructure"], ["payment-system", "Payment System", "booking-and-fintech"],
  ["robinhood", "Stock Trading App (Robinhood)", "booking-and-fintech"], ["fb-live-comments", "Live Comments (Facebook Live)", "messaging-and-realtime"],
  ["notification-system", "Notification System", "messaging-and-realtime"], ["metrics-monitoring", "Metrics Monitoring & Alerting", "data-and-analytics"],
  ["strava", "Fitness Tracking (Strava)", "geo-and-marketplace"], ["gopuff", "Local Delivery (Gopuff)", "geo-and-marketplace"],
];

export const RESOURCES: Resource[] = [
  ...entries.map(([id, title, url, type, topics]) => ({ id, title, url, type, topics })),
  ...breakdowns.map(([slug, title, category]) => ({ id: `hi-bd-${slug}`, title: `Hello Interview breakdown: ${title}`, url: `https://www.hellointerview.com/learn/system-design/problem-breakdowns/${slug}`, type: "article" as const, topics: [category] })),
];

export function getResource(id: string): Resource | undefined {
  return RESOURCES.find((resource) => resource.id === id);
}
