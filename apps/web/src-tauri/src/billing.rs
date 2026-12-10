use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RustLineInput {
    pub qty_units: i64,
    pub pack_size: i64,
    pub is_loose: bool,
    pub unit_mrp_paise: i64,
    pub discount_pct_bps: i64,
    pub gst_rate_bps: i64,
    pub is_custom_charge: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RustInvoiceTotals {
    pub gross_subtotal_paise: i64,
    pub total_discount_paise: i64,
    pub net_taxable_paise: i64,
    pub total_tax_paise: i64,
    pub round_off_paise: i64,
    pub net_payable_paise: i64,
}

fn round_div(num: i64, den: i64) -> i64 {
    if den == 0 {
        return 0;
    }
    ((num as f64) / (den as f64)).round() as i64
}

/// Integer-paise invoice verifier mirroring packages/shared/src/billing/computeInvoice.ts
pub fn compute_totals_paise(lines: &[RustLineInput]) -> RustInvoiceTotals {
    let mut gross_subtotal = 0i64;
    let mut total_discount = 0i64;
    let mut net_taxable = 0i64;
    let mut net_before_round = 0i64;

    for l in lines {
        let qty = l.qty_units.max(0);
        let pack = l.pack_size.max(1);
        let mrp = l.unit_mrp_paise.max(0);
        let disc_bps = l.discount_pct_bps.clamp(0, 10_000);
        let gst_bps = l.gst_rate_bps.max(0);

        let line_gross = if l.is_custom_charge || !l.is_loose {
            qty * mrp
        } else {
            round_div(qty * mrp, pack)
        };
        let line_disc = round_div(line_gross * disc_bps, 10_000);
        let line_net = (line_gross - line_disc).max(0);
        let taxable = round_div(line_net * 10_000, 10_000 + gst_bps);

        gross_subtotal += line_gross;
        total_discount += line_disc;
        net_taxable += taxable;
        net_before_round += line_net;
    }

    let net_payable_rupees = round_div(net_before_round, 100);
    let net_payable_paise = net_payable_rupees * 100;
    let round_off_paise = net_payable_paise - net_before_round;

    RustInvoiceTotals {
        gross_subtotal_paise: gross_subtotal,
        total_discount_paise: total_discount,
        net_taxable_paise: net_taxable,
        total_tax_paise: net_before_round - net_taxable,
        round_off_paise,
        net_payable_paise,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn golden_fixture_matches_paise() {
        let lines = vec![
            RustLineInput { qty_units: 2, pack_size: 10, is_loose: false, unit_mrp_paise: 22350, discount_pct_bps: 1000, gst_rate_bps: 1200, is_custom_charge: false },
            RustLineInput { qty_units: 3, pack_size: 15, is_loose: false, unit_mrp_paise: 19900, discount_pct_bps: 1500, gst_rate_bps: 1200, is_custom_charge: false },
            RustLineInput { qty_units: 2, pack_size: 15, is_loose: false, unit_mrp_paise: 14850, discount_pct_bps: 1200, gst_rate_bps: 1200, is_custom_charge: false },
            RustLineInput { qty_units: 3, pack_size: 15, is_loose: false, unit_mrp_paise: 3350, discount_pct_bps: 0, gst_rate_bps: 1200, is_custom_charge: false },
            RustLineInput { qty_units: 2, pack_size: 10, is_loose: false, unit_mrp_paise: 2150, discount_pct_bps: 500, gst_rate_bps: 500, is_custom_charge: false },
        ];
        let res = compute_totals_paise(&lines);
        assert_eq!(res.net_taxable_paise, 117_427);
        assert_eq!(res.round_off_paise, -46);
        assert_eq!(res.net_payable_paise, 131_200);
    }
}
