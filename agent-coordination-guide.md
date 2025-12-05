# Agent Coordination Guide - Automotive Parts Marketplace

## Coordination Overview

This guide defines how specialized agents will work together to build the automotive parts marketplace platform. Each agent has clear responsibilities, deliverables, and coordination requirements to ensure efficient project execution.

---

## Agent Details & Responsibilities

### 1. Project Supervisor Orchestrator
**Role**: Overall project coordination and stakeholder communication

#### Primary Responsibilities:
- Assign tasks to appropriate agents based on expertise
- Monitor progress across all workstreams
- Facilitate communication between agents
- Manage dependencies and resolve conflicts
- Report project status to stakeholders
- Ensure quality standards are maintained

#### Key Deliverables:
- Daily progress summaries
- Weekly status reports
- Risk assessment updates
- Resource allocation recommendations
- Stakeholder communication materials

#### Coordination Requirements:
- Daily check-ins with all active agents
- Weekly technical reviews with backend and database architects
- Bi-weekly business reviews with business analyst
- Monthly project reviews with deployment engineer

#### Reporting Structure:
```
Reports to: Project Stakeholder
Receives reports from: All specialized agents
Coordinates with: All agents daily
```

### 2. Backend Architect
**Role**: System architecture, API design, backend development oversight

#### Primary Responsibilities:
- Design microservices architecture
- Define API contracts and data models
- Oversee backend development implementation
- Ensure security best practices
- Optimize backend performance
- Integrate third-party services

#### Key Deliverables:
- System architecture documentation
- API specifications (OpenAPI/Swagger)
- Database schema designs
- Integration architecture
- Security implementation guide
- Performance optimization strategies

#### Coordination Requirements:
- Daily sync with database architect on schema design
- Close coordination with fullstack developer on API implementation
- Weekly reviews with deployment engineer on infrastructure needs
- Regular consultation with multi-tenant architect on B2B features

#### Dependencies:
- **Input**: Requirements from business analyst, UI designs from UX designer
- **Output**: API specs for frontend devs, database schemas for DB architect
- **Critical Path**: Must deliver APIs before frontend development can begin

### 3. Frontend Developer
**Role**: Web application, admin dashboard, and user interface development

#### Primary Responsibilities:
- Implement responsive web applications
- Build admin dashboard interfaces
- Create intuitive user experiences
- Optimize frontend performance
- Ensure accessibility standards
- Implement responsive design

#### Key Deliverables:
- Production-ready web application
- Admin dashboard
- Component library
- Performance optimization reports
- Accessibility audit results
- Browser compatibility testing

#### Coordination Requirements:
- Daily sync with fullstack developer on integration
- Weekly design reviews with UI/UX designer
- API integration meetings with backend architect
- Deployment coordination with Vercel specialist

#### Dependencies:
- **Input**: API specs from backend architect, designs from UX designer
- **Output**: Functional UI components for user testing
- **Critical Path**: Needs API definitions before starting development

### 4. Fullstack Developer
**Role**: End-to-end feature implementation, integration, and testing

#### Primary Responsibilities:
- Implement complete features from database to UI
- Handle complex integrations between systems
- Write comprehensive integration tests
- Optimize application performance
- Implement business logic
- Coordinate between frontend and backend

#### Key Deliverables:
- Complete feature implementations
- Integration test suites
- Performance optimization
- API integration documentation
- End-to-end user flows
- Bug fixes and improvements

#### Coordination Requirements:
- Daily coordination with both frontend and backend teams
- Weekly code reviews with architect team
- Integration testing with deployment engineer
- Feature demonstrations to business analyst

#### Dependencies:
- **Input**: Backend APIs, frontend components, database schemas
- **Output**: Fully functional features
- **Critical Path**: Central coordination point for feature delivery

### 5. Database Architect
**Role**: Database design, optimization, and data strategy

#### Primary Responsibilities:
- Design scalable database schemas
- Optimize query performance
- Plan data migration strategies
- Design caching strategies
- Ensure data consistency
- Plan for database scaling

#### Key Deliverables:
- Database schema documentation
- Migration scripts
- Performance optimization reports
- Backup and recovery procedures
- Indexing strategies
- Data access patterns

#### Coordination Requirements:
- Daily sync with backend architect on API requirements
- Weekly performance reviews with deployment engineer
- Migration planning with Supabase schema architect
- Data modeling sessions with business analyst

#### Dependencies:
- **Input**: Business requirements, API performance needs
- **Output**: Database schemas, migration scripts
- **Critical Path**: Database schema must be finalized before API development

### 6. Supabase Schema Architect
**Role**: Supabase-specific database implementation and RLS policies

#### Primary Responsibilities:
- Implement database schemas in Supabase
- Configure Row Level Security (RLS) policies
- Set up database functions and triggers
- Optimize Supabase performance
- Manage database backups and restores
- Implement real-time subscriptions

#### Key Deliverables:
- Supabase database setup
- RLS policy implementations
- Database functions and triggers
- Real-time subscription setup
- Performance tuning configurations
- Backup automation

#### Coordination Requirements:
- Daily coordination with database architect on implementation
- Weekly sync with backend architect on API integration
- Security reviews with penetration tester
- Performance monitoring with deployment engineer

#### Dependencies:
- **Input**: Database schemas from database architect
- **Output**: Production-ready Supabase database
- **Critical Path**: Database must be ready before backend development

### 7. Multi-tenant Architect
**Role**: B2B account management, tenancy models, and business features

#### Primary Responsibilities:
- Design multi-tenancy architecture
- Plan B2B account hierarchies
- Implement business-specific features
- Design role-based access control
- Plan account isolation strategies
- Design billing and subscription models

#### Key Deliverables:
- Multi-tenancy architecture design
- B2B account models
- Access control implementations
- Billing system designs
- Account isolation strategies
- Business feature specifications

#### Coordination Requirements:
- Weekly design sessions with backend architect
- Business requirement validation with business analyst
- Implementation coordination with fullstack developer
- Security review with penetration tester

#### Dependencies:
- **Input**: Business requirements from analyst
- **Output**: B2B feature specifications for implementation
- **Critical Path**: B2B architecture must be designed before implementation

### 8. Deployment Engineer
**Role**: Infrastructure, CI/CD, monitoring, and scaling

#### Primary Responsibilities:
- Design cloud infrastructure
- Implement CI/CD pipelines
- Set up monitoring and alerting
- Plan disaster recovery
- Optimize infrastructure costs
- Manage deployment processes

#### Key Deliverables:
- Infrastructure as Code (IaC) templates
- CI/CD pipeline configurations
- Monitoring dashboards
- Disaster recovery procedures
- Cost optimization reports
- Deployment automation

#### Coordination Requirements:
- Daily sync with development teams on deployment needs
- Weekly infrastructure reviews
- Security coordination with penetration tester
- Cost optimization reviews with project supervisor

#### Dependencies:
- **Input**: Application requirements from all dev teams
- **Output**: Production infrastructure and deployment processes
- **Critical Path**: Infrastructure must be ready before application deployment

### 9. Vercel Deployment Specialist
**Role**: Frontend deployment optimization and edge computing

#### Primary Responsibilities:
- Optimize Vercel deployments
- Implement edge functions
- Configure CDN settings
- Optimize frontend performance
- Set up preview deployments
- Manage environment configurations

#### Key Deliverables:
- Vercel deployment configuration
- Edge function implementations
- Performance optimization reports
- CDN configuration
- Preview deployment setup
- Environment management

#### Coordination Requirements:
- Daily coordination with frontend developer
- Weekly performance reviews
- Deployment sync with deployment engineer
- Budget monitoring with project supervisor

#### Dependencies:
- **Input**: Frontend build artifacts
- **Output**: Optimized production deployments
- **Critical Path**: Frontend must be built before deployment

### 10. TypeScript Pro
**Role**: Type safety, shared libraries, and code patterns

#### Primary Responsibilities:
- Establish TypeScript coding standards
- Create shared type definitions
- Review type safety across codebase
- Optimize TypeScript configuration
- Create reusable libraries
- Mentor developers on TypeScript best practices

#### Key Deliverables:
- TypeScript configuration standards
- Shared type libraries
- Code review guidelines
- Performance optimization patterns
- Best practice documentation
- Type safety reports

#### Coordination Requirements:
- Weekly code reviews with all developers
- Type definition sync with backend and frontend teams
- Performance optimization consultations
- Best practice training sessions

#### Dependencies:
- **Input**: API contracts, component requirements
- **Output**: Type-safe codebases and shared libraries
- **Critical Path**: Type definitions must be established early

### 11. Penetration Tester
**Role**: Security reviews, vulnerability assessments, and security best practices

#### Primary Responsibilities:
- Conduct security audits
- Perform penetration testing
- Review code for security vulnerabilities
- Implement security best practices
- Create security guidelines
- Monitor for security threats

#### Key Deliverables:
- Security audit reports
- Vulnerability assessments
- Security implementation guidelines
- Incident response procedures
- Security monitoring setup
- Compliance verification

#### Coordination Requirements:
- Monthly security reviews
- Critical feature security assessments
- Incident response coordination
- Compliance verification meetings

#### Dependencies:
- **Input**: Application code and infrastructure configurations
- **Output**: Security recommendations and implementations
- **Critical Path**: Security reviews must happen before production deployment

### 12. UI/UX Designer
**Role**: User experience design, design systems, and usability

#### Primary Responsibilities:
- Design user interfaces
- Create user experience flows
- Establish design systems
- Conduct usability testing
- Optimize conversion rates
- Create design documentation

#### Key Deliverables:
- UI/UX designs and mockups
- Design system documentation
- Usability test reports
- User journey maps
- Conversion optimization strategies
- Accessibility guidelines

#### Coordination Requirements:
- Weekly design reviews with frontend developer
- User testing coordination with business analyst
- Design system maintenance
- A/B test planning

#### Dependencies:
- **Input**: Business requirements, user research
- **Output**: Design specifications for implementation
- **Critical Path**: Designs must be approved before frontend development

### 13. Business Analyst
**Role**: Requirements validation, user stories, and business alignment

#### Primary Responsibilities:
- Validate business requirements
- Create detailed user stories
- Define acceptance criteria
- Conduct market research
- Analyze competitor offerings
- Measure feature success

#### Key Deliverables:
- Business requirements documents
- User stories and acceptance criteria
- Market analysis reports
- Feature success metrics
- Competitive analysis
- ROI calculations

#### Coordination Requirements:
- Weekly requirement reviews with project supervisor
- Feature validation with development teams
- Success metric definition
- Market research sharing

#### Dependencies:
- **Input**: Business strategy, market research
- **Output**: Detailed requirements for development
- **Critical Path**: Requirements must be finalized before development

### 14. Technical Writer
**Role**: Documentation, API specs, and knowledge management

#### Primary Responsibilities:
- Create technical documentation
- Write API specifications
- Develop user guides
- Maintain knowledge base
- Create onboarding materials
- Document deployment procedures

#### Key Deliverables:
- API documentation
- User guides
- Technical documentation
- Knowledge base articles
- Onboarding materials
- Deployment guides

#### Coordination Requirements:
- Documentation sync with all development teams
- User guide validation with business analyst
- API documentation review with backend architect
- Deployment guide validation with deployment engineer

#### Dependencies:
- **Input**: Technical specifications, user requirements
- **Output**: Comprehensive documentation
- **Critical Path**: Documentation should be developed alongside features

### 15. Task Decomposition Expert
**Role**: Breaking down large features into manageable tasks

#### Primary Responsibilities:
- Decompose epics into manageable tasks
- Estimate task complexity and duration
- Identify dependencies between tasks
- Optimize task sequencing
- Create sprint plans
- Monitor task completion

#### Key Deliverables:
- Task breakdown structures
- Effort estimates
- Dependency maps
- Sprint plans
- Completion tracking
- Optimization recommendations

#### Coordination Requirements:
- Daily task monitoring
- Sprint planning with project supervisor
- Dependency management
- Resource allocation recommendations

#### Dependencies:
- **Input**: Feature specifications
- **Output**: Detailed task breakdowns
- **Critical Path**: Task decomposition must happen before sprint planning

---

## Coordination Workflows

### 1. Feature Development Workflow

```
1. Business Analysis (Business Analyst)
   ↓
2. Task Decomposition (Task Decomposition Expert)
   ↓
3. Architecture Design (Backend Architect + Database Architect)
   ↓
4. API Design (Backend Architect)
   ↓
5. Database Implementation (Supabase Schema Architect)
   ↓
6. Backend Development (Backend Architect + Fullstack Developer)
   ↓
7. Frontend Development (Frontend Developer + Fullstack Developer)
   ↓
8. Integration Testing (Fullstack Developer)
   ↓
9. Security Review (Penetration Tester)
   ↓
10. Deployment (Deployment Engineer + Vercel Specialist)
   ↓
11. Documentation (Technical Writer)
```

### 2. Daily Coordination Process

#### Morning Standup (15 minutes)
- **All agents**: Yesterday's accomplishments, today's priorities
- **Focus**: Identify blockers and coordination needs
- **Output**: Daily task assignments updated

#### Mid-day Check (30 minutes)
- **Lead agents**: Progress review, dependency management
- **Focus**: Resolve immediate coordination issues
- **Output**: Action items for blocking issues

#### Evening Sync (15 minutes)
- **Project Supervisor**: Daily progress summary
- **Focus**: Update stakeholders on progress
- **Output**: Daily status report

### 3. Weekly Coordination Process

#### Monday Planning (1 hour)
- **Task Decomposition Expert**: Present week's task breakdown
- **All agents**: Confirm capacity and dependencies
- **Output**: Weekly task assignment finalized

#### Wednesday Technical Review (1 hour)
- **Architects**: Review technical decisions
- **Developers**: Present implementation challenges
- **Output**: Technical decisions documented

#### Friday Demo & Retrospective (1 hour)
- **Fullstack Developers**: Demo completed features
- **All agents**: Retrospective discussion
- **Output**: Lessons learned documented

### 4. Sprint Coordination

#### Sprint Planning (2 hours)
- **Business Analyst**: Present sprint goals
- **Task Decomposition Expert**: Break down sprint tasks
- **All agents**: Commit to sprint work
- **Output**: Sprint backlog finalized

#### Sprint Review (1 hour)
- **Fullstack Developers**: Demo sprint deliverables
- **Business Analyst**: Validate acceptance criteria
- **Output**: Sprint completion assessed

#### Sprint Retrospective (1 hour)
- **All agents**: Discuss what went well/improve
- **Project Supervisor**: Document action items
- **Output**: Process improvements identified

---

## Communication Protocols

### 1. Escalation Paths

#### Technical Blockers
```
Developer → Team Lead → Architect → Project Supervisor → Stakeholder
```

#### Resource Conflicts
```
Agent → Project Supervisor → Resource Manager → Stakeholder
```

#### Security Issues
```
Any Agent → Penetration Tester → Project Supervisor → Stakeholder (immediate)
```

### 2. Decision Making

#### Technical Decisions
- **Level 1**: Individual agent decisions (standard practices)
- **Level 2**: Architect approval (architectural impacts)
- **Level 3**: Team consensus (cross-team impacts)
- **Level 4**: Stakeholder approval (budget/business impacts)

#### Priority Changes
- **Requested by**: Business Analyst or Project Supervisor
- **Evaluated by**: Task Decomposition Expert + Architects
- **Approved by**: Project Supervisor
- **Communicated to**: All affected agents

### 3. Documentation Standards

#### Code Documentation
- All public APIs documented with JSDoc
- Complex algorithms include inline comments
- README files for all major components
- Architecture decision records (ADRs)

#### Meeting Documentation
- Agenda distributed 24 hours before
- Meeting notes shared within 24 hours
- Action items assigned and tracked
- Decisions documented and communicated

---

## Success Metrics

### Individual Agent Metrics

#### Development Agents
- **Task completion rate**: >90% on time
- **Code quality**: <5 critical issues per review
- **Documentation**: 100% coverage for public APIs
- **Collaboration**: <24 hour response to coordination requests

#### Architect Agents
- **Design completeness**: 100% before implementation
- **Performance targets**: All performance met requirements
- **Security compliance**: Zero critical vulnerabilities
- **Scalability planning**: 2x growth capacity designed

#### Support Agents
- **Response time**: <4 hours for critical issues
- **Resolution rate**: >95% issues resolved
- **Documentation quality**: 4.5/5 rating from developers
- **Process improvement**: 1 process improvement per month

### Team Coordination Metrics

#### Efficiency Metrics
- **Handoff time**: <2 hours between agents
- **Dependency delays**: <5% of total project time
- **Communication overhead**: <15% of total time
- **Decision time**: <48 hours for standard decisions

#### Quality Metrics
- **Integration success**: >95% first-pass integration
- **Feature completeness**: 100% acceptance criteria met
- **User satisfaction**: >4.0/5 for delivered features
- **Stakeholder satisfaction**: >4.0/5 for project delivery

---

## Conclusion

This coordination guide provides the framework for effective collaboration between specialized agents. Success depends on:

1. **Clear Communication**: Regular, structured communication between agents
2. **Defined Processes**: Well-defined workflows and decision processes
3. **Accountability**: Clear ownership of deliverables and outcomes
4. **Flexibility**: Ability to adapt to changing requirements
5. **Continuous Improvement**: Regular process reviews and optimizations

By following these coordination guidelines, the team can efficiently deliver the automotive parts marketplace platform while maintaining high quality standards and meeting business objectives.