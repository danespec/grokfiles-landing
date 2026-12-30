// Public citation membership only. Any publication or registry drift invalidates review.
// v3.94 adds the March 10 discovery letter cited in entries 4 and 24.
// Both DS9 anchors, the indexable DOJ dossier and live editorial canonical were checked.
// The retrieval models remain unchanged.
export const ATLAS_GRAPH_MODEL_REBIND = Object.freeze({
  model_publication_sha256:"ab1a5c339cc025ea50b1b9d430f11ab699273aadc4a5777440ffb25002375760",
  published_data_sha256:"6ba7a99e136174cdc1f7cc0a24ee7163121a2fc295e5d87fb48652b7612c46bc",
  published_registry_sha256:"eb6c72e5a1660d0233a6a5a637e3b3d4517f829e2356c637ff464752accda638"
});
export const ATLAS_GRAPH_REVIEW = Object.freeze({
  published_data_sha256:"6ba7a99e136174cdc1f7cc0a24ee7163121a2fc295e5d87fb48652b7612c46bc",
  published_registry_sha256:"eb6c72e5a1660d0233a6a5a637e3b3d4517f829e2356c637ff464752accda638",
  stories:Object.freeze([
    Object.freeze({id:"3",document_ids:Object.freeze(["EFTA00022062","EFTA02731082"])}),
    Object.freeze({id:"4",document_ids:Object.freeze(["EFTA00039416","EFTA00039025","EFTA00039660"])}),
    Object.freeze({id:"24",document_ids:Object.freeze(["EFTA00039416"])}),
    Object.freeze({id:"13",document_ids:Object.freeze(["EFTA00356456"])}),
    Object.freeze({id:"P4",document_ids:Object.freeze(["EFTA02730996","EFTA02731023"])}),
    Object.freeze({id:"P13",document_ids:Object.freeze(["EFTA00022062"])}),
    Object.freeze({id:"P15",document_ids:Object.freeze(["EFTA00016622"])})
  ]),
  editorial_paths:Object.freeze({
    EFTA00039025:"/investigations/doj-oig-report-as-backbone",
    EFTA00039660:"/investigations/late-july-watch-status-records",
    EFTA00039416:"/investigations/ch0080-video-file-windows",
    EFTA00016622:"/reels/indyke-kahn-civil-complaint-flight-records",
    EFTA00022062:"/reels/andrew-doj-judicial-review-efta00088020",
    EFTA00356456:"/investigations/barak-st-thomas-dec-2014",
    EFTA02730996:"/reels/leon-black-dechert-158-million-efta02730996",
    EFTA02731023:"/reels/leon-black-dechert-158-million-efta02730996",
    EFTA02731082:"/reels/les-wexner-attorney-proffer-efta02731082"
  })
});
