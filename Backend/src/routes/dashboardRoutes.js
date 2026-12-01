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
