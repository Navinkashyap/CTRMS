import express from "express";
import Project from "../models/Project.js";
import Client from "../models/Client.js";
import Invoice from "../models/Invoice.js";
import Vendor from "../models/Vendor.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const { range } = req.query;
    let startDate;
    if (range === "Today") {
      startDate = new Date();
      startDate.setHours(0,0,0,0);
    } else if (range === "Last 7 Days") {
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 6);
      startDate.setHours(0,0,0,0);
    } else if (range === "Last 30 Days") {
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 29);
      startDate.setHours(0,0,0,0);
    } else if (range === "Last 12 Months") {
      startDate = new Date();
      startDate.setMonth(startDate.getMonth() - 11);
      startDate.setDate(1);
      startDate.setHours(0,0,0,0);
    }

    const matchQuery = startDate ? { createdAt: { $gte: startDate } } : {};
    const invoiceMatchQuery = startDate ? { invoiceDate: { $gte: startDate } } : {};

    const COMPLETED = [
      { status: { $regex: /^completed$/i } },
      { projectStatus: { $regex: /^completed$/i } },
    ];
    // Revenue is what has actually been issued: drafts are not invoices yet.
    const ISSUED = { status: { $not: { $regex: /^draft$/i } } };
    // An invoice without a currency was raised in INR (the schema default).
    const INR = { $or: [{ currency: { $exists: false } }, { currency: null }, { currency: "" }, { currency: "INR" }] };

    // The headline numbers are ALL-TIME totals, so they always equal what the
    // Projects / Clients / Vendors / Invoice lists show. (They used to follow the
    // date range, which made "Total Projects" smaller than the project list.)
    // The selected range only drives the "new in range" figures and the charts.
    const [
      projectsCount,
      clientsCount,
      vendorsCount,
      invoicesCount,
      completedProjects,
      newProjects,
      newClients,
      newVendors,
      newInvoices,
    ] = await Promise.all([
      Project.countDocuments(),
      Client.countDocuments(),
      Vendor.countDocuments(),
      Invoice.countDocuments(),
      Project.countDocuments({ $or: COMPLETED }),
      Project.countDocuments(matchQuery),
      Client.countDocuments(matchQuery),
      Vendor.countDocuments(matchQuery),
      Invoice.countDocuments(invoiceMatchQuery),
    ]);
    const pendingProjects = projectsCount - completedProjects;

    // Upcoming deadlines: open projects only. Nearest future date first, then the
    // overdue ones (most recently missed first) so ancient leftovers don't bury
    // what is actually due next.
    const openWithDates = await Project.find({
      $and: [
        { status: { $not: { $regex: /^completed$/i } } },
        { projectStatus: { $not: { $regex: /^completed$/i } } },
        { $or: [{ deadline: { $exists: true, $ne: null } }, { dueDate: { $exists: true, $ne: null } }] },
      ],
    })
      .select("projectName projectId projectCode deadline dueDate")
      .lean();
    const now = Date.now();
    const dueOf = (p) => new Date(p.deadline || p.dueDate).getTime();
    const upcomingDeadlines = openWithDates
      .filter((p) => Number.isFinite(dueOf(p)))
      .sort((a, b) => {
        const aFuture = dueOf(a) >= now;
        const bFuture = dueOf(b) >= now;
        if (aFuture !== bFuture) return aFuture ? -1 : 1;
        return aFuture ? dueOf(a) - dueOf(b) : dueOf(b) - dueOf(a);
      })
      .slice(0, 5);

    // Revenue: INR is the headline (the dashboard shows ₹); any other currency is
    // reported separately instead of being added to rupees.
    const revenueGroups = await Invoice.aggregate([
      { $match: ISSUED },
      {
        $group: {
          _id: { $cond: [{ $in: [{ $ifNull: ["$currency", "INR"] }, ["", "INR"]] }, "INR", "$currency"] },
          total: { $sum: "$totalAmount" },
        },
      },
    ]);
    const totalRevenue = revenueGroups.find((r) => r._id === "INR")?.total || 0;
    const otherCurrencyRevenue = revenueGroups
      .filter((r) => r._id !== "INR")
      .map((r) => ({ currency: r._id, total: r.total }));
    const [{ total: newRevenue = 0 } = {}] = await Invoice.aggregate([
      { $match: { ...invoiceMatchQuery, ...ISSUED, ...INR } },
      { $group: { _id: null, total: { $sum: "$totalAmount" } } },
    ]);

    // Unpaid Invoices
    const unpaidInvoices = await Invoice.find({
      status: { $regex: /^(pending|overdue)$/i } // issued but not paid (drafts excluded)
    })
    .populate("client", "name")
    .sort({ createdAt: -1, invoiceDate: -1 })
    .limit(5);

    // Top Clients by Revenue
    const topClientsAggregation = await Invoice.aggregate([
      {
        $group: {
          _id: "$client",
          totalRevenue: { $sum: "$totalAmount" }
        }
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "clients",
          localField: "_id",
          foreignField: "_id",
          as: "clientDetails"
        }
      },
      { $unwind: "$clientDetails" }
    ]);

    const topClients = topClientsAggregation.map(item => ({
      ...item.clientDetails,
      totalRevenue: item.totalRevenue
    }));

    // Activities
    const latestProjects = await Project.find().sort({ createdAt: -1 }).limit(2);
    const latestClients = await Client.find().sort({ createdAt: -1 }).limit(2);
    
    let activities = [];
    latestProjects.forEach(p => {
      activities.push({
        title: "New Project Added",
        desc: p.projectName || p.projectCode || "A new project was created",
        time: "Recently",
        dot: "bg-indigo-500",
        date: p.createdAt || new Date()
      });
    });
    latestClients.forEach(c => {
      activities.push({
        title: "New Client Onboarded",
        desc: c.name || "A new client registered",
        time: "Recently",
        dot: "bg-emerald-500",
        date: c.createdAt || new Date()
      });
    });
    
    activities.sort((a, b) => new Date(b.date) - new Date(a.date));

    if (activities.length === 0) {
      activities = [
        { title: "System Ready", desc: "Awaiting new activities...", time: "Just now", dot: "bg-slate-400" },
        { title: "Server Maintenance", desc: "Routine backup and update completed.", time: "2d ago", dot: "bg-slate-300" },
      ];
    }

    res.json({
      success: true,
      data: {
        projectsCount,
        pendingProjects,
        completedProjects,
        clientsCount,
        vendorsCount,
        invoicesCount,
        totalRevenue,
        otherCurrencyRevenue,
        // Created inside the selected range (all-time when range is "All Time").
        inRange: {
          projects: newProjects,
          clients: newClients,
          vendors: newVendors,
          invoices: newInvoices,
          revenue: newRevenue,
        },
        upcomingDeadlines,
        unpaidInvoices,
        topClients,
        activities
      }
    });
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    res.status(500).json({ success: false, message: "Error fetching dashboard statistics" });
  }
});

// Extra dashboard figures: status cards, per-currency revenue and the three
// "table view" reports (projects per month, quarterly revenue, monthly sales).
const CURRENCIES = ["INR", "USD", "EUR", "GBP"];
const normCurrency = (c) => String(c || "INR").trim().toUpperCase() || "INR";
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthLabel = (d) => d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
const quarterOf = (d) => ({ year: d.getFullYear(), q: Math.floor(d.getMonth() / 3) + 1 });
const emptyByCurrency = () => Object.fromEntries(CURRENCIES.map((c) => [c, 0]));

router.get("/insights", async (_req, res) => {
  try {
    const now = new Date();
    const COMPLETED = [
      { status: { $regex: /^completed$/i } },
      { projectStatus: { $regex: /^completed$/i } },
    ];
    const NOT_COMPLETED = {
      $and: [
        { status: { $not: { $regex: /^completed$/i } } },
        { projectStatus: { $not: { $regex: /^completed$/i } } },
      ],
    };
    const ISSUED = { status: { $not: { $regex: /^draft$/i } } };

    // 12 month window, oldest first, ending with the current month
    const months = [];
    for (let i = 11; i >= 0; i -= 1) months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
    const windowStart = months[0];
    // 4 quarter window (current quarter + 3 before it)
    const cur = quarterOf(now);
    const quarters = [];
    for (let i = 3; i >= 0; i -= 1) {
      const idx = cur.year * 4 + (cur.q - 1) - i;
      quarters.push({ year: Math.floor(idx / 4), q: (idx % 4) + 1 });
    }
    const quarterStart = new Date(quarters[0].year, (quarters[0].q - 1) * 3, 1);
    const invoicesFrom = quarterStart < windowStart ? quarterStart : windowStart;

    const [
      inProgress,
      completed,
      poReceived,
      pendingGroups,
      completedProjects,
      invoicedProjectIds,
      revenueGroups,
      projectsInWindow,
      invoicesInWindow,
    ] = await Promise.all([
      Project.countDocuments({
        $and: [
          NOT_COMPLETED,
          { $or: [{ status: { $regex: /^in progress$/i } }, { projectStatus: { $regex: /^in progress$/i } }] },
        ],
      }),
      Project.countDocuments({ $or: COMPLETED }),
      Project.countDocuments({ clientPO: { $exists: true, $nin: [null, ""] } }),
      Invoice.aggregate([
        { $match: { status: { $regex: /^(pending|overdue)$/i } } },
        { $group: { _id: { $ifNull: ["$currency", "INR"] }, total: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
      ]),
      Project.find({ $or: COMPLETED }).select("_id").lean(),
      Invoice.distinct("project", { project: { $ne: null }, ...ISSUED }),
      Invoice.aggregate([
        { $match: ISSUED },
        { $group: { _id: { $ifNull: ["$currency", "INR"] }, total: { $sum: "$totalAmount" } } },
      ]),
      Project.find({ $or: [{ createdAt: { $gte: windowStart } }, { dateOfDelivery: { $gte: windowStart } }, { updatedAt: { $gte: windowStart } }] })
        .select("createdAt updatedAt dateOfDelivery status projectStatus")
        .lean(),
      Invoice.find({ invoiceDate: { $gte: invoicesFrom }, ...ISSUED }).select("invoiceDate totalAmount currency").lean(),
    ]);

    // Pending invoices: how many, and how much per currency
    const pendingByCurrency = {};
    let pendingCount = 0;
    pendingGroups.forEach((g) => {
      const c = normCurrency(g._id);
      pendingByCurrency[c] = (pendingByCurrency[c] || 0) + g.total;
      pendingCount += g.count;
    });

    // To be invoiced: completed projects that have no issued invoice yet
    const invoiced = new Set(invoicedProjectIds.map(String));
    const toBeInvoiced = completedProjects.filter((p) => !invoiced.has(String(p._id))).length;

    // Revenue per currency (all time, issued invoices)
    const revenue = emptyByCurrency();
    const otherRevenue = {};
    revenueGroups.forEach((g) => {
      const c = normCurrency(g._id);
      if (c in revenue) revenue[c] += g.total;
      else otherRevenue[c] = (otherRevenue[c] || 0) + g.total;
    });

    // Projects per month: created, and completed (by delivery date, else last update)
    const projectsPerMonth = months.map((m) => ({ month: monthKey(m), label: monthLabel(m), created: 0, completed: 0 }));
    const monthIndex = new Map(projectsPerMonth.map((row, i) => [row.month, i]));
    projectsInWindow.forEach((p) => {
      const created = p.createdAt ? monthIndex.get(monthKey(new Date(p.createdAt))) : undefined;
      if (created !== undefined) projectsPerMonth[created].created += 1;
      const isDone = /^completed$/i.test(p.status || "") || /^completed$/i.test(p.projectStatus || "");
      if (isDone) {
        const doneAt = new Date(p.dateOfDelivery || p.updatedAt || p.createdAt);
        const at = monthIndex.get(monthKey(doneAt));
        if (at !== undefined) projectsPerMonth[at].completed += 1;
      }
    });

    // Monthly sales (per currency) and the average month
    const monthlySales = months.map((m) => ({ month: monthKey(m), label: monthLabel(m), ...emptyByCurrency() }));
    const salesIndex = new Map(monthlySales.map((row, i) => [row.month, i]));
    // Quarterly revenue (per currency) + invoice count
    const quarterlyRevenue = quarters.map((q) => ({ key: `${q.year}-Q${q.q}`, label: `Q${q.q} ${q.year}`, ...emptyByCurrency(), invoices: 0 }));
    const quarterIndex = new Map(quarterlyRevenue.map((row, i) => [row.key, i]));

    invoicesInWindow.forEach((inv) => {
      const c = normCurrency(inv.currency);
      const d = new Date(inv.invoiceDate);
      const amount = Number(inv.totalAmount) || 0;
      const mi = salesIndex.get(monthKey(d));
      if (mi !== undefined && c in monthlySales[mi]) monthlySales[mi][c] += amount;
      const { year, q } = quarterOf(d);
      const qi = quarterIndex.get(`${year}-Q${q}`);
      if (qi !== undefined) {
        if (c in quarterlyRevenue[qi]) quarterlyRevenue[qi][c] += amount;
        quarterlyRevenue[qi].invoices += 1;
      }
    });
    const salesTotal = emptyByCurrency();
    monthlySales.forEach((row) => CURRENCIES.forEach((c) => (salesTotal[c] += row[c])));
    const salesAverage = Object.fromEntries(CURRENCIES.map((c) => [c, salesTotal[c] / monthlySales.length]));

    res.json({
      success: true,
      data: {
        cards: {
          inProgress,
          completed,
          poReceived,
          pendingInvoices: { count: pendingCount, byCurrency: pendingByCurrency },
          toBeInvoiced,
          revenue: { ...revenue, other: otherRevenue },
        },
        currencies: CURRENCIES,
        projectsPerMonth,
        quarterlyRevenue,
        monthlySales: { months: monthlySales, total: salesTotal, average: salesAverage },
      },
    });
  } catch (error) {
    console.error("Error fetching dashboard insights:", error);
    res.status(500).json({ success: false, message: "Error fetching dashboard insights" });
  }
});

const getChartAggregation = async (Model, dateField, range, isSumAmount = false) => {
  const now = new Date();
  let startDate;
  let formatString;
  let slots = [];
  
  if (range === "Today") {
    startDate = new Date(now.setHours(0,0,0,0));
    formatString = "%H"; 
    for (let i = 0; i <= 23; i++) slots.push(String(i).padStart(2, '0'));
  } else if (range === "Last 7 Days") {
    startDate = new Date();
    startDate.setDate(startDate.getDate() - 6);
    startDate.setHours(0,0,0,0);
    formatString = "%Y-%m-%d";
    for (let i = 0; i < 7; i++) {
      let d = new Date(startDate);
      d.setDate(d.getDate() + i);
      slots.push(d.toISOString().split('T')[0]);
    }
  } else if (range === "Last 30 Days") {
    startDate = new Date();
    startDate.setDate(startDate.getDate() - 29);
    startDate.setHours(0,0,0,0);
    formatString = "%Y-%m-%d";
    for (let i = 0; i < 30; i++) {
      let d = new Date(startDate);
      d.setDate(d.getDate() + i);
      slots.push(d.toISOString().split('T')[0]);
    }
  } else if (range === "Last 12 Months") {
    startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 11);
    startDate.setDate(1);
    startDate.setHours(0,0,0,0);
    formatString = "%Y-%m";
    for (let i = 0; i < 12; i++) {
      let d = new Date(startDate);
      d.setMonth(d.getMonth() + i);
      slots.push(d.toISOString().slice(0, 7));
    }
  }

  const matchStage = startDate ? { [dateField]: { $gte: startDate } } : {};
  
  const pipeline = [
    { $match: matchStage },
    {
      $group: {
        _id: { $dateToString: { format: formatString, date: `$${dateField}` } },
        value: isSumAmount ? { $sum: "$totalAmount" } : { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ];

  const results = await Model.aggregate(pipeline);
  
  const dataMap = {};
  results.forEach(r => { dataMap[r._id] = r.value });

  const finalData = slots.map(slot => {
    let label = slot;
    if (range === "Today") {
      label = `${slot}:00`;
    } else if (range === "Last 7 Days" || range === "Last 30 Days") {
      const d = new Date(slot);
      label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    } else if (range === "Last 12 Months") {
      const d = new Date(slot + "-01");
      label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    }
    
    return {
      label,
      value: dataMap[slot] || 0
    };
  });

  return finalData;
};

router.get("/chart", async (req, res) => {
  try {
    const { metric, range } = req.query;
    let Model;
    let dateField = "createdAt";
    let isSumAmount = false;

    if (metric === "Total Projects") Model = Project;
    else if (metric === "Total Clients") Model = Client;
    else if (metric === "Total Revenue") {
      Model = Invoice;
      dateField = "invoiceDate";
      isSumAmount = true;
    }
    else if (metric === "Total Vendors") Model = Vendor;
    else return res.status(400).json({ success: false, message: "Invalid metric" });

    // Handle "All Time" by default defaulting to Last 12 Months for simplicity
    const activeRange = range === "All Time" ? "Last 12 Months" : (range || "Last 30 Days");
    
    const chartData = await getChartAggregation(Model, dateField, activeRange, isSumAmount);

    res.json({ success: true, data: chartData });
  } catch (error) {
    console.error("Error fetching chart data:", error);
    res.status(500).json({ success: false, message: "Error fetching chart data" });
  }
});

export default router;
