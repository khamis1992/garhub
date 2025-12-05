# Wireframes & User Flows - Automotive Parts Marketplace

## User Flow Diagrams

### 1. Authentication Flow

#### User Registration Flow
```
User Lands → Select User Type → Registration Form → Email Verification → Profile Setup → Dashboard
    ↓              ↓                 ↓                ↓               ↓             ↓
  Landing      B2B Dealer      Basic Info        Verify Email     Complete     Welcome
  Page         B2C Buyer       Company Info      Send Link       Details       Dashboard
                Admin          Personal Info     Check Inbox      Preferences   Role-based
```

#### Login Flow
```
Login Page → Enter Credentials → Validate → 2FA Check → Role Detection → Dashboard
    ↓              ↓               ↓         ↓           ↓             ↓
  Email/Password  Validate       Success   SMS/Email    Load User     Show
  Social Login    Format         Failed    Code          Role          Relevant
  Remember Me     Security       Retry     Verify        Permissions  Dashboard
```

### 2. Parts Search & Discovery Flow

#### Advanced Search Flow
```
Search Bar → Filters Applied → Results Display → Sort/Refine → Part Details → Actions
    ↓            ↓               ↓               ↓           ↓           ↓
  Initial      Category        Grid/List       Price       Compare     Add to
  Query        Brand           View             Availability   Specs      Cart
  Suggestions   Year/Make/     Pagination       Dealer        Alternative Wishlist
                Model          Loading More     Rating        Parts       RFQ
                VIN            Quick View       Location      Reviews    Compare
```

#### Compatibility Checker Flow
```
VIN Input → Vehicle Detection → Compatible Parts → Filter by Brand → Compare Options
    ↓            ↓                  ↓               ↓             ↓
  Manual VIN   Database Match     Part List       Brand Filter   Side-by-side
  Camera Scan  Make/Model/Year    Availability    Price Range   Feature
  Upload Photo Year/Model/Trim    Alternative     Quality        Comparison
                Error Handling    Options        Warranty       Action
```

### 3. B2B Dealer Dashboard Flow

#### Inventory Management Flow
```
Dashboard → Inventory View → Add/Edit Part → Bulk Operations → Pricing Strategy
    ↓           ↓               ↓               ↓               ↓
  Overview    Search Parts    Part Details    Select Items    Dynamic
  Stats       Filter List     Specifications  Upload CSV      Pricing
  Alerts      Sort Options    Photos          Edit in Bulk    Stock-based
  Quick Add   Quick Edit      Compatibility   Delete          Margin Rules
```

#### Order Processing Flow
```
Orders List → Order Details → Update Status → Communication → Fulfillment
    ↓            ↓               ↓               ↓              ↓
  New Orders   Customer Info    Progress        Message        Shipping
  Processing   Items Ordered    Tracking Number  Attachments    Label
  Shipped      Payment Status  Delivery Date    History        Tracking
  Completed    Special Notes   Quality Check   Notifications  Archive
```

## Screen Wireframes

### 1. Landing Page (Desktop)

```
┌─────────────────────────────────────────────────────────────────┐
│ [Logo]    Search Bar [🔍]    [Parts] [Dealers] [RFQ] [Login]    │
├─────────────────────────────────────────────────────────────────┤
│ Hero Section:                                                 │
│ "Find the Right Parts, Fast"                                  │
│ [🔍 Search by Part Number, VIN, or Vehicle Model]             │
│ [Advanced Search] [Browse Catalog]                            │
├─────────────────────────────────────────────────────────────────┤
│ Popular Categories:                                           │
│ [Engine] [Transmission] [Brakes] [Electrical] [Body]          │
├─────────────────────────────────────────────────────────────────┤
│ Featured Dealers (Verified):                                  │
│ [Dealer1 ⭐4.8] [Dealer2 ⭐4.9] [Dealer3 ⭐4.7]                │
├─────────────────────────────────────────────────────────────────┤
│ Trust Signals:                                                │
│ ✓ 10,000+ Verified Dealers  ✓ 24/7 Support  ✓ Price Match    │
└─────────────────────────────────────────────────────────────────┘
```

### 2. Parts Search Results (Desktop)

```
┌─────────────────────────────────────────────────────────────────┐
│ Results for: "Brake Pads Toyota Camry 2020" (2,847 results)    │
├─────────────────────────────────────────────────────────────────┤
│ Filters:                                                       │
│ Brand: [Toyota ▼] [OEM] [Aftermarket]                        │
│ Price: [Min $] - [Max $]                                      │
│ Location: [UAE ▼]                                            │
│ Rating: [⭐4+ ▼]                                              │
│ In Stock: [✓] Only                                           │
│                                                               │
│ Sort: [Relevance ▼]  View: [Grid] [List]  Compare [0]        │
├─────────────────────────────────────────────────────────────────┤
│ [Image]  Brake Pad Set - Toyota OEM   $45.99  Dubai Dealer A  │
│          Part #04465-07040           ⭐4.7   ⚡In Stock      │
│          ✓ OEM Quality ✓ Same Day Ship [Compare] [Add]       │
├─────────────────────────────────────────────────────────────────┤
│ [Image]  Premium Brake Pads           $38.99  Dubai Dealer B  │
│          Aftermarket Premium          ⭐4.5   ⚡2-day         │
│          ✓ 2yr Warranty ✓ Free Ship   [Compare] [Add]       │
└─────────────────────────────────────────────────────────────────┘
```

### 3. Part Details Page (Desktop)

```
┌─────────────────────────────────────────────────────────────────┐
│ Navigation: Parts > Engine > Oil Filters                       │
├─────────────────────────────────────────────────────────────────┤
│ Part Details                           │ Dealer Information    │
│                                       │                        │
│ [Main Image] [Gallery ▼]              │ [Dealer Logo]         │
│                                       │                        │
│ Toyota OEM Oil Filter                  │ Dubai Auto Parts      │
│ Part #: 04152-YZZA1                    │ ⭐⭐⭐⭐⭐ (4.8/5)       │
│                                       │ ✓ Verified Dealer     │
│ Specifications:                        │ ✓ Fast Response       │
│ • Brand: Toyota OEM                    │ • 1568 Parts Listed   │
│ • Type: Oil Filter                     │ • 98% Ship Same Day   │
│ • Material: High-Grade                │ • Avg Response: 2.3h  │
│ • Weight: 0.2kg                       │                        │
│                                       │ [Contact Dealer]      │
│ Compatibility:                         │ [View All Parts]      │
│ ✓ Toyota Camry 2018-2023              │ [Save Dealer]         │
│ ✓ Toyota RAV4 2019-2023               │                        │
│ ✓ Toyota Avalon 2019-2022             │ Price: $12.99         │
│                                       │ Quantity: [1 ▼]       │
│ [Check Vehicle Compatibility]         │ [Add to Cart]         │
│                                       │ [Add to RFQ]          │
├─────────────────────────────────────────────────────────────────┤
│ Description:                                                     │
│ Genuine Toyota oil filter designed for optimal engine protection│
│ and performance. Meets all Toyota specifications.                │
├─────────────────────────────────────────────────────────────────┤
│ Reviews (247):                                                    │
│ ⭐⭐⭐⭐⭐ "Perfect fit, genuine part" - Dubai Workshop            │
│ ⭐⭐⭐⭐ "Good quality, fast delivery" - Sharjah Buyer             │
└─────────────────────────────────────────────────────────────────┘
```

### 4. B2B Dealer Dashboard (Desktop)

```
┌─────────────────────────────────────────────────────────────────┐
│ [Logo] Dashboard | Inventory | Orders | RFQs | Analytics | [User]│
├─────────────────────────────────────────────────────────────────┤
│ Welcome, Ahmed's Auto Parts                                     │
├─────────────────────────────────────────────────────────────────┤
│ Today's Summary:                                               │
│ [New Orders: 12]  [Pending RFQs: 8]  [Low Stock: 15]          │
│ [Revenue: $4,280]  [Messages: 3]  [Alerts: 2]                 │
├─────────────────────────────────────────────────────────────────┤
│ Quick Actions:                                                 │
│ [Add New Part] [Bulk Update Prices] [Import CSV] [View Reports]│
├─────────────────────────────────────────────────────────────────┤
│ Recent Orders:                     │ Low Stock Alerts:        │
│ Order #1234 - $580 - Processing    │ Oil Filter (15 left)     │
│ Order #1235 - $230 - Shipped       │ Brake Pads (8 left)      │
│ Order #1236 - $890 - New          │ Air Filter (12 left)     │
│ [View All Orders]                  │ [Manage Inventory]       │
├─────────────────────────────────────────────────────────────────┤
│ Performance Chart:                                            │
│ [Weekly Sales Graph]                                           │
│ 📈 Sales: $28,450 (+12%)  📦 Orders: 156 (+8%)               │
└─────────────────────────────────────────────────────────────────┘
```

### 5. Mobile App Wireframes

#### 5.1 Mobile Home Screen
```
┌─────────────────────────┐
│ ☰    AutoPartsHub    🔔 │
├─────────────────────────┤
│ 🔍 Search parts...      │
│   📷 Camera | 🎤 Voice │
├─────────────────────────┤
│ Quick Categories:       │
│ [🔧 Engine] [⚙️ Trans] │
│ [🛑 Brakes] [🔋 Battery]│
├─────────────────────────┤
│ Recent Searches:        │
│ • Brake pads Camry      │
│ • Oil filter Toyota     │
├─────────────────────────┤
│ Featured Deals:         │
│ 💰 20% off Brakes       │
│ 🚚 Free Shipping Today  │
├─────────────────────────┤
│ [Home] [Search] [Orders] [Profile] │
└─────────────────────────┘
```

#### 5.2 Mobile Search Results
```
┌─────────────────────────┐
│ ← Brake Pads Toyota     │
│ 2,847 results           │
├─────────────────────────┤
│ 🔍 [Filters] [Sort]     │
├─────────────────────────┤
│ [Img] Toyota OEM       │
│      Brake Pad Set     │
│      $45.99 ⭐4.7      │
│      Dubai ⚡ In Stock │
│      ➕ [Add to Cart]  │
├─────────────────────────┤
│ [Img] Premium Pads     │
│      Aftermarket       │
│      $38.99 ⭐4.5      │
│      Sharjah 2-day    │
│      ➕ [Add to Cart]  │
├─────────────────────────┤
│ [Img] Budget Option    │
│      Economy Brake     │
│      $28.99 ⭐4.2      │
│      Abu Dhabi 3-day  │
│      ➕ [Add to Cart]  │
├─────────────────────────┤
│    [Home] [Search] [Orders] [Profile]    │
└─────────────────────────┘
```

#### 5.3 Mobile Part Details
```
┌─────────────────────────┐
│ ← Toyota OEM Oil Filter │
├─────────────────────────┤
│ [Gallery Image]         │
├─────────────────────────┤
│ Part #04152-YZZA1      │
│ Toyota OEM             │
│ ⭐⭐⭐⭐⭐ 4.8 (247)     │
│                        │
│ 💰 $12.99              │
│ 📍 Dubai, In Stock     │
│                        │
│ [Add to Cart]          │
│ [Add to RFQ]           │
├─────────────────────────┤
│ 📋 Specifications:     │
│ • Brand: Toyota OEM    │
│ • Weight: 0.2kg       │
│                        │
│ 🚗 Compatibility:      │
│ ✓ Camry 2018-2023     │
│ ✓ RAV4 2019-2023      │
│ [Check Your Car]       │
├─────────────────────────┤
│ 📱 Contact Dealer      │
│ 🏪 Dubai Auto Parts    │
│ ⭐4.8 • ⚡Fast         │
└─────────────────────────┘
```

#### 5.4 Mobile Dealer Dashboard
```
┌─────────────────────────┐
│ ☰ Ahmed's Auto Parts 👤│
├─────────────────────────┤
│ Today's Summary:        │
│ 💰 $4,280  📦 12 Orders │
│ 📨 3 Messages  ⚠️ 2     │
├─────────────────────────┤
│ Quick Actions:          │
│ [➕ Add Part] [📊 Report]│
│ [📦 Inventory] [💬 RFQ]  │
├─────────────────────────┤
│ Recent Orders:          │
│ #1234 • $580 • Process  │
│ #1235 • $230 • Shipped  │
│ #1236 • $890 • New     │
│ [View All]              │
├─────────────────────────┤
│ Low Stock Alerts:       │
│ ⚠️ Oil Filter (15)      │
│ ⚠️ Brake Pads (8)       │
│ [Manage Inventory]      │
├─────────────────────────┤
│    [Home] [Orders] [RFQ] [More]    │
└─────────────────────────┘
```

### 6. RFQ (Request for Quotation) Flow

#### RFQ Creation (Desktop)
```
┌─────────────────────────────────────────────────────────────────┐
│ Create New RFQ                                                │
├─────────────────────────────────────────────────────────────────┤
│ RFQ Details:                                                   │
│ Title: [Fleet Brake Pads - Toyota Camry 2018-2020]           │
│ Description: [Need 50 sets for fleet maintenance...]         │
│                                                               │
│ Quantity: [50] Unit: [Sets ▼]                                 │
│ Budget Range: [$40] - [$60] per set                         │
│ Delivery Location: [Dubai, UAE]                              │
│ Required By: [2024-02-15]                                    │
├─────────────────────────────────────────────────────────────────┤
│ Parts List:                                                   │
│ 1. Brake Pad Set - Front - OEM Quality                        │
│    Part #: [Specify or Let Dealers Suggest]                   │
│    Vehicle: Toyota Camry 2018-2020                            │
│                                                               │
│ 2. [Add Another Part]                                        │
├─────────────────────────────────────────────────────────────────┤
│ Additional Requirements:                                      │
│ ☐ Certification Required ☐ Warranty Minimum 2 years         │
│ ☐ Installation Service ☐ Bulk Discount Request              │
├─────────────────────────────────────────────────────────────────┤
│ Target Dealers:                                               │
│ ☐ Open to All Verified Dealers                               │
│ ☐ Only UAE Dealers ☐ GCC Wide                                │
│ ☐ Preferred: [Dealer1, Dealer2]                              │
├─────────────────────────────────────────────────────────────────┤
│ [Save Draft] [Preview] [Post RFQ]                             │
└─────────────────────────────────────────────────────────────────┘
```

#### RFQ Bidding Interface (Desktop)
```
┌─────────────────────────────────────────────────────────────────┐
│ RFQ #5678 - Fleet Brake Pads - Active Bids (4)               │
├─────────────────────────────────────────────────────────────────┤
│ Posted 2 days ago • Closes in 5 days • 12 Views               │
├─────────────────────────────────────────────────────────────────┤
│ Bid #1 - Dubai Auto Parts ⭐4.9 ⚡1-day [Lead Bid]           │
│ Total: $2,450 ($49 per set)                                   │
│ • OEM Quality Parts • 2-Year Warranty • Free Delivery         │
│ • Can deliver by Feb 10                                       │
│ [Accept Bid] [Message Dealer] [View Profile]                  │
├─────────────────────────────────────────────────────────────────┤
│ Bid #2 - Sharjah Motors ⭐4.7 ⚡2-day                         │
│ Total: $2,400 ($48 per set)                                   │
│ • Premium Aftermarket • 1-Year Warranty • $50 Delivery        │
│ • Can deliver by Feb 12                                       │
│ [Compare] [Message Dealer] [View Profile]                     │
├─────────────────────────────────────────────────────────────────┤
│ Bid #3 - Abu Dhabi Parts ⭐4.8 ⚡3-day                        │
│ Total: $2,350 ($47 per set)                                   │
│ • Economy Grade • 6-Month Warranty • Free Delivery            │
│ • Can deliver by Feb 14                                       │
│ [Compare] [Message Dealer] [View Profile]                     │
├─────────────────────────────────────────────────────────────────┤
│ [Close RFQ] [Extend Deadline] [Post Similar RFQ]              │
└─────────────────────────────────────────────────────────────────┘
```

### 7. Comparison Tool Interface

#### Side-by-Side Parts Comparison
```
┌─────────────────────────────────────────────────────────────────┐
│ Compare Parts (3 selected)                                     │
├─────────────────────────────────────────────────────────────────┤
│ Feature                 │ Option 1        │ Option 2        │ Option 3        │
├─────────────────────────────────────────────────────────────────┤
│ [Image]                │ [OEM Image]     │ [Premium Img]   │ [Economy Img]   │
│ Product                │ Toyota OEM      │ Premium         │ Economy         │
│ Part #                 │ 04465-07040     │ PP-TOY-2020     │ EC-TOY-BP-01    │
│ Price                  │ $45.99          │ $38.99          │ $28.99          │
│ Rating                 │ ⭐4.7           │ ⭐4.5           │ ⭐4.2           │
│ Availability           │ ⚡ Same Day     ⚡ 2-day         ⚡ 3-day        │
│ Warranty               │ 24 months       │ 12 months       │ 6 months        │
│                       │                 │                 │                 │
│ Specifications:        │                 │                 │                 │
│ • Brand                │ Toyota OEM      │ Premium Plus    │ Economy Line    │
│ • Material             │ Ceramic         │ Semi-Metallic   │ Organic         │
│ • Certifications       │ ✓ ISO/TS 16949  ✓ ISO 9001      ✓ Basic         │
│                       │                 │                 │                 │
│ Dealer Info:           │                 │                 │                 │
│ • Name                 │ Dubai Auto      │ Sharjah Motors  │ Abu Dhabi Parts │
│ • Rating               │ ⭐4.9 ⚡Fast     │ ⭐4.7 ⚡Medium   │ ⭐4.8 ⚡Slow     │
│ • Response Time        │ 1.2 hours       │ 2.5 hours       │ 4.1 hours       │
│                       │                 │                 │                 │
│                       │ [Add to Cart]   │ [Add to Cart]   │ [Add to Cart]   │
└─────────────────────────────────────────────────────────────────┘
```

## User Interaction Patterns

### 1. Search Enhancement Features

#### Progressive Search
```
Initial State: [Search parts...]
Type "Brake":
  → Show suggestions: "Brake Pads", "Brake Rotors", "Brake Fluid"
Type "Brake Pads":
  → Add vehicle filter: "For which vehicle?"
  → Show popular makes: Toyota, Honda, BMW, Mercedes
Type "Brake Pads Toyota":
  → Show year suggestions: 2023, 2022, 2021, 2020
  → Display instant results count
```

#### Voice Search Interface
```
🎤 "Find brake pads for my 2020 Toyota Camry in Dubai"
→ Auto-fill: [Brake Pads] [Toyota] [Camry] [2020] [Location: Dubai]
→ Confirm: "Searching for brake pads for Toyota Camry 2020 in Dubai..."
```

#### Camera Search Flow
```
📷 Open Camera → Scan Part/OEM Label → Image Processing → Match Results
          ↓              ↓                ↓              ↓
     Camera UI       OCR Recognition   Database Match  Confidence Score
     Flashlight      Text Extraction   Part Lookup     Show Results
     Gallery         Manual Override   Alternative     Similar Parts
```

### 2. Bulk Operations Patterns

#### Dealer Bulk Actions
```
Select Multiple Parts → Choose Action → Configure → Execute → Review
        ↓                   ↓           ↓           ↓           ↓
   [Select All]      [Update Price]  [Set New    [Processing] [Completed]
   [Select Range]    [Delete Items]  Price]      [Progress]  [Summary]
   [Import Select]   [Change Status] [Rules]     [Errors]    [Undo]
```

#### RFQ Bulk Responses
```
Multiple RFQs → Template Response → Personalize → Send → Track
      ↓            ↓               ↓           ↓          ↓
  [Select RFQs]  [Use Template]   [Edit per   [Send All]  [Dashboard]
  [Filter by]    [Create New]     RFQ]        [Schedule]  [Analytics]
```

### 3. Mobile-Specific Interactions

#### Swipe Actions
```
Order List:
  → Swipe Right: Mark as Complete
  → Swipe Left: View Details / Contact

Inventory List:
  → Swipe Right: Edit Item
  → Swipe Left: Delete / Archive
```

#### Pull-to-Refresh
```
Dashboard → Pull Down → Refresh Data → Update Time
Orders → Pull Down → Check Status Updates → Show New Items
Search → Pull Down → Refresh Filters/Results
```

#### Floating Action Buttons
```
Dealer Dashboard:
  ➕ FAB: Add New Part
  📊 Secondary: View Analytics

Parts Search:
  📱 FAB: Camera Search
  🎤 Secondary: Voice Search

RFQ List:
  ➕ FAB: Create New RFQ
```

## Error States & Edge Cases

### 1. Search No Results
```
┌─────────────────────────────────────────────────────────────────┐
│ No results found for "super rare part name"                    │
├─────────────────────────────────────────────────────────────────┤
│ Suggestions:                                                   │
│ • Check spelling: "super rare part name" vs "super rare parts" │
│ • Try broader terms: "part name" or "rare parts"              │
│ • Browse category: [Engine Parts] [Transmission]               │
├─────────────────────────────────────────────────────────────────┤
│ Still can't find it?                                           │
│ [Post RFQ] [Contact Support] [Request Part]                    │
├─────────────────────────────────────────────────────────────────┤
│ Popular Alternatives:                                          │
│ [Similar Part 1] [Similar Part 2] [Similar Part 3]             │
└─────────────────────────────────────────────────────────────────┘
```

### 2. Network Error States
```
┌─────────────────────────────────────────────────────────────────┐
│ Connection Lost                                                │
├─────────────────────────────────────────────────────────────────┤
│ Unable to connect. Please check your internet connection.      │
│                                                               │
│ Last cached data available from 2 minutes ago                  │
│                                                               │
│ [Retry] [View Cached Data] [Offline Mode]                      │
├─────────────────────────────────────────────────────────────────┤
│ You can still:                                                 │
│ • Browse cached parts                                          │
│ • View saved items                                             │
│ • Draft RFQs (will sync when online)                          │
└─────────────────────────────────────────────────────────────────┘
```

### 3. Inventory Management Errors
```
┌─────────────────────────────────────────────────────────────────┐
│ Import Failed                                                  │
├─────────────────────────────────────────────────────────────────┤
│ 325 of 500 items imported successfully                         │
│                                                               │
│ Errors found:                                                 │
│ • 45 items missing part numbers                               │
│ • 80 items with invalid pricing                               │
│ • 50 items with duplicate SKUs                                │
├─────────────────────────────────────────────────────────────────┤
│ Options:                                                       │
│ [Review Errors] [Continue with Valid Items] [Cancel Import]    │
│ [Download Error Report] [Fix & Re-upload]                      │
└─────────────────────────────────────────────────────────────────┘
```

These wireframes and user flows provide a comprehensive blueprint for the automotive parts marketplace interface, covering all key user journeys and interaction patterns for both B2B and B2C users across desktop and mobile platforms.