// Vantage | Sales Intelligence — Power Query date table
// Copyright (c) 2026 Kalash Gite. All rights reserved.
//
// Use this if you prefer to build DimDate in Power Query instead of importing
// data/DimDate.csv. In Power BI Desktop: Home → Transform data → New source →
// Blank query → Advanced Editor, paste this script, then rename the query DimDate.

let
    StartDate = #date(2023, 1, 1),
    EndDate = #date(2025, 12, 31),
    DayCount = Duration.Days(EndDate - StartDate) + 1,
    DateList = List.Dates(StartDate, DayCount, #duration(1, 0, 0, 0)),
    DateTable = Table.FromList(DateList, Splitter.SplitByNothing(), {"date"}, null, ExtraValues.Error),
    TypedDate = Table.TransformColumnTypes(DateTable, {{"date", type date}}),
    AddYear = Table.AddColumn(TypedDate, "year", each Date.Year([date]), Int64.Type),
    AddQuarter = Table.AddColumn(AddYear, "quarter", each "Q" & Text.From(Date.QuarterOfYear([date])), type text),
    AddMonth = Table.AddColumn(AddQuarter, "month", each Date.Month([date]), Int64.Type),
    AddMonthName = Table.AddColumn(AddMonth, "month_name", each Date.MonthName([date]), type text),
    AddMonthShort = Table.AddColumn(AddMonthName, "month_short", each Text.Start([month_name], 3), type text),
    AddDay = Table.AddColumn(AddMonthShort, "day", each Date.Day([date]), Int64.Type),
    AddWeekday = Table.AddColumn(AddDay, "day_of_week", each Date.DayOfWeekName([date]), type text),
    AddWeekdayNum = Table.AddColumn(AddWeekday, "day_of_week_num", each Date.DayOfWeek([date], Day.Monday) + 1, Int64.Type),
    AddWeekend = Table.AddColumn(AddWeekdayNum, "is_weekend", each if [day_of_week_num] >= 6 then 1 else 0, Int64.Type),
    FinalColumns = Table.SelectColumns(
        AddWeekend,
        {"date", "year", "quarter", "month", "month_name", "month_short", "day", "day_of_week", "day_of_week_num", "is_weekend"}
    )
in
    FinalColumns
