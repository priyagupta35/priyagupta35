<div align="center">

<img src="https://capsule-render.vercel.app/api?type=rect&color=0:141E30,50:243B55,100:4776A8&height=205&section=header&text=PRIYA%20GUPTA&fontSize=48&fontColor=FFFFFF&fontAlignY=40&desc=BACKEND%20SOFTWARE%20ENGINEERING%20%7C%20JAVA%20%7C%20PYTHON&descSize=14&descAlignY=68" width="100%" alt="Priya Gupta — Backend Software Engineering" />

<p>
  <a href="https://www.linkedin.com/in/priya-gupta35"><img src="https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="LinkedIn" /></a>
  <a href="mailto:priyaguptaindia56@gmail.com"><img src="https://img.shields.io/badge/Email-Contact-EA4335?style=for-the-badge&logo=gmail&logoColor=white" alt="Email" /></a>
  <a href="https://github.com/priyagupta35"><img src="https://img.shields.io/badge/GitHub-Projects-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub" /></a>
</p>

<sub> B.Tech · Computer Science & Business Systems · 2023–2027 · Kolkata, India </sub>

</div>

---

## ✨ A little about me

<div align="center">

### I like turning complex problems into clean, dependable backend systems.

</div>

Hey! I’m a **Computer Science & Business Systems undergraduate at Netaji Subhash Engineering College (2023–2027)** who enjoys working behind the scenes — where APIs connect, data flows, and applications come to life.

I build with **Java, Spring Boot, Python, and SQL**. From designing REST endpoints and securing user access to experimenting with event-driven workflows, I’m interested in understanding not just *how* software works, but *why* it works well.

<div align="center">

🛠️ **BUILD** — Backend services · REST APIs · Clean code

🧠 **EXPLORE** — Microservices · Distributed systems · System design

🌱 **GROW** — Learn by building · Solve real problems · Keep improving

</div>

> *Curiosity starts the build. Consistency makes it better.*

<sub>Currently looking for opportunities to contribute, learn, and grow as a Software Engineer / Backend Developer intern.</sub>

## Technical toolkit

<div align="center">

| Languages | Backend & APIs | Data & Messaging | Developer tools |
|:--:|:--:|:--:|:--:|
| Java · Python · SQL | Spring Boot · FastAPI · Hibernate | PostgreSQL · MySQL · Kafka · Redis | Git · Maven · Docker · Postman |

<br/>

<img src="https://skillicons.dev/icons?i=java,python,spring,fastapi,postgres,mysql,redis,kafka,docker,git,github&theme=dark" alt="Java, Python, Spring, FastAPI, PostgreSQL, MySQL, Redis, Kafka, Docker and Git" />

</div>

**Also familiar with:** Spring MVC, Spring Data JPA, Spring Security, JWT, BCrypt, Role-Based Access Control, REST APIs, OpenAPI, Swagger, Docker Compose.

## 🚀 Projects

<p align="center">
  <i>Practical builds, thoughtful backend design, and continuous learning.</i>
</p>

<div align="center">

### 📰 TechPulse
**A smarter way to follow technology news**

[![Java](https://img.shields.io/badge/Java-17-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://www.java.com/) [![Spring Boot](https://img.shields.io/badge/Spring_Boot-Backend-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot) [![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

</div>

TechPulse is a **multi-service technology news platform** built to collect articles from external sources, organize them, and make them available through a dedicated delivery API. It separates the ingestion workflow from the consumer-facing service, making the system easier to maintain and extend. The project also explores AI-assisted article summaries to help readers get the key points quickly.

**What it does**
- Fetches technology news on a schedule and processes incoming articles.
- Filters duplicate content before it reaches the application.
- Exposes REST APIs for retrieving and managing article data.
- Applies JWT authentication and role-based access control to protected endpoints.
- Experiments with AI-assisted article summarization.

**Built with:** Java 17 · Spring Boot · Spring Security · Spring AI · PostgreSQL · MySQL · Docker

**Explore the code:** [Platform](https://github.com/priyagupta35/techpulse) · [Ingestion service](https://github.com/priyagupta35/news-ingestion-service) · [Delivery service](https://github.com/priyagupta35/news-delivery-service) · [Docker setup](https://github.com/priyagupta35/techpulse-docker)

---

<div align="center">

### 🚚 LogiStream
**An event-driven logistics and delivery workflow**

[![Python](https://img.shields.io/badge/Python-FastAPI-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/) [![Kafka](https://img.shields.io/badge/Apache_Kafka-Event_Streaming-231F20?style=flat-square&logo=apachekafka&logoColor=white)](https://kafka.apache.org/) [![Redis](https://img.shields.io/badge/Redis-Geo_Search-DC382D?style=flat-square&logo=redis&logoColor=white)](https://redis.io/)

</div>

LogiStream is a **logistics workflow application** focused on the movement of an order from dispatch to delivery. It brings together event streaming, location-aware driver discovery, and real-time tracking to model how different parts of a delivery system communicate. An operations dashboard provides a convenient view of activity and system signals.

**What it does**
- Uses Kafka events to coordinate order and delivery workflow updates.
- Uses Redis GEO capabilities to identify nearby drivers.
- Persists application data in PostgreSQL.
- Streams tracking updates through WebSockets.
- Exposes operational metrics with Prometheus and presents workflow information in a Streamlit dashboard.

**Built with:** Python · FastAPI · Apache Kafka · Redis GEO · PostgreSQL · WebSockets · Prometheus · Streamlit · Docker

**Explore the code:** [LogiStream repository](https://github.com/priyagupta35/LogiStream)

---

<div align="center">

### 💳 ExpenseFlow
**A secure API for personal expense management**

[![Java](https://img.shields.io/badge/Java-Spring_Boot-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://www.java.com/) [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/) [![JWT](https://img.shields.io/badge/JWT-Authentication-000000?style=flat-square&logo=jsonwebtokens&logoColor=white)](https://jwt.io/)

</div>

ExpenseFlow is a **personal finance REST API** designed to help users record and organize income and expenses. It focuses on secure access and keeping each user's financial records scoped to their account. The API also provides summary endpoints that make it easier to understand spending patterns over time.

**What it does**
- Supports authenticated access using JWT and BCrypt password hashing.
- Organizes income, expenses, and categories for individual users.
- Keeps transaction data scoped to the authenticated user.
- Provides monthly and category-wise financial summaries.
- Documents endpoints through an interactive Swagger UI.

**Built with:** Java · Spring Boot · Spring Security · Spring Data JPA · PostgreSQL · Docker

**Try it:** [Source code](https://github.com/priyagupta35/ExpenseFlow) · [Live API](https://expenseflow-1-n72u.onrender.com) · [Swagger UI](https://expenseflow-1-n72u.onrender.com/swagger-ui/index.html)

---

<div align="center">

### 🧩 Java DSA Practice
**Building strong foundations, one problem at a time**

[![Java](https://img.shields.io/badge/Java-Algorithms-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://www.java.com/)

</div>

This repository is a **hands-on collection of data structure and algorithm implementations in Java**. It serves as a space to practise problem-solving, understand core concepts through code, and improve the ability to choose suitable approaches for different programming problems.

**Topics covered**
- Arrays and strings
- Recursion and linked lists
- Binary search
- Stacks and queues

**Built with:** Java · Data Structures · Algorithms

**Explore the code:** [Java DSA Practice](https://github.com/priyagupta35/java-dsa-practice)

## GitHub activity

<div align="center">

<img height="165" src="https://github-readme-stats.vercel.app/api?username=priyagupta35&show_icons=true&theme=tokyonight&hide_border=true&rank_icon=github" alt="GitHub statistics" />
<img height="165" src="https://github-readme-stats.vercel.app/api/top-langs/?username=priyagupta35&layout=compact&theme=tokyonight&hide_border=true" alt="Most used languages" />

<img src="https://streak-stats.demolab.com?user=priyagupta35&theme=tokyonight&hide_border=true" alt="GitHub contribution streak" />

</div>

---

<div align="center">

### Let’s connect

**Interested in building useful software, solving engineering problems, and growing with a collaborative team.**

<a href="https://www.linkedin.com/in/priya-gupta35">LinkedIn</a> &nbsp; · &nbsp;
<a href="mailto:priyaguptaindia56@gmail.com">Email</a> &nbsp; · &nbsp;
<a href="https://github.com/priyagupta35">GitHub</a>

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:141E30,50:243B55,100:4776A8&height=105&section=footer" width="100%" alt="" />

</div>
