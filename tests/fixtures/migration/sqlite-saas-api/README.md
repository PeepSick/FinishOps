# teamtasks-api

Multi-tenant SaaS task API. Deployed as 6 replicas behind a load balancer.
Concurrent writers per tenant: up to 300. Tenants: thousands; data volume
grows to hundreds of millions of rows. Requires row-level security per tenant
and point-in-time recovery with read replicas for reporting.
