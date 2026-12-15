import { Scan } from "../models/Scan.js";

export async function getAnalyticsSummary(req, res, next) {
  try {
    const userId = req.user._id;
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setUTCDate(fourteenDaysAgo.getUTCDate() - 13);
    fourteenDaysAgo.setUTCHours(0, 0, 0, 0);

    const [
      overviewAgg,
      typeAgg,
      riskAgg,
      dailyAgg,
      indicatorsAgg,
      recentScans,
    ] = await Promise.all([
      Scan.aggregate([
        { $match: { userId } },
        {
          $group: {
            _id: null,
            totalScans: { $sum: 1 },
            phishingCount: {
              $sum: { $cond: [{ $eq: ["$prediction", "Phishing"] }, 1, 0] },
            },
            legitimateCount: {
              $sum: { $cond: [{ $eq: ["$prediction", "Legitimate"] }, 1, 0] },
            },
            highCriticalAlerts: {
              $sum: { $cond: [{ $in: ["$riskLevel", ["High", "Critical"]] }, 1, 0] },
            },
            avgRiskScore: { $avg: "$riskScore" },
          },
        },
      ]),
      Scan.aggregate([
        { $match: { userId } },
        {
          $group: {
            _id: "$scanType",
            total: { $sum: 1 },
            phishing: {
              $sum: { $cond: [{ $eq: ["$prediction", "Phishing"] }, 1, 0] },
            },
            legitimate: {
              $sum: { $cond: [{ $eq: ["$prediction", "Legitimate"] }, 1, 0] },
            },
          },
        },
      ]),
      Scan.aggregate([
        { $match: { userId } },
        {
          $group: {
            _id: "$riskLevel",
            count: { $sum: 1 },
          },
        },
      ]),
      Scan.aggregate([
        { $match: { userId, createdAt: { $gte: fourteenDaysAgo } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
            },
            total: { $sum: 1 },
            phishing: {
              $sum: { $cond: [{ $eq: ["$prediction", "Phishing"] }, 1, 0] },
            },
            legitimate: {
              $sum: { $cond: [{ $eq: ["$prediction", "Legitimate"] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Scan.aggregate([
        { $match: { userId } },
        { $unwind: "$topIndicators" },
        {
          $group: {
            _id: "$topIndicators",
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      Scan.find({ userId })
        .sort({ createdAt: -1 })
        .limit(5)
        .select(
          "channel scanType targetSummary prediction mlProbability riskScore riskLevel createdAt"
        )
        .lean(),
    ]);

    const overview = overviewAgg[0] || {
      totalScans: 0,
      phishingCount: 0,
      legitimateCount: 0,
      highCriticalAlerts: 0,
      avgRiskScore: 0,
    };

    const channelMap = {
      url: { scanType: "url", total: 0, phishing: 0, legitimate: 0 },
      email: { scanType: "email", total: 0, phishing: 0, legitimate: 0 },
    };
    for (const item of typeAgg) {
      if (channelMap[item._id]) {
        channelMap[item._id] = {
          scanType: item._id,
          total: item.total,
          phishing: item.phishing,
          legitimate: item.legitimate,
        };
      }
    }

    const riskMap = { Low: 0, Medium: 0, High: 0, Critical: 0 };
    for (const item of riskAgg) {
      if (item._id in riskMap) {
        riskMap[item._id] = item.count;
      }
    }

    return res.status(200).json({
      success: true,
      summary: {
        totalScans: overview.totalScans,
        phishingCount: overview.phishingCount,
        legitimateCount: overview.legitimateCount,
        highCriticalAlerts: overview.highCriticalAlerts,
        averageRiskScore: Number((overview.avgRiskScore || 0).toFixed(1)),
      },
      urlVsEmail: [channelMap.url, channelMap.email],
      riskDistribution: Object.entries(riskMap).map(([level, count]) => ({
        riskLevel: level,
        count,
      })),
      dailyTrends: dailyAgg.map((d) => ({
        date: d._id,
        total: d.total,
        phishing: d.phishing,
        legitimate: d.legitimate,
      })),
      topSuspiciousIndicators: indicatorsAgg.map((ind) => ({
        indicator: ind._id,
        count: ind.count,
      })),
      recentScans,
    });
  } catch (err) {
    return next(err);
  }
}
